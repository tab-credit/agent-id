#!/usr/bin/env bash
# Read-only launch check of a Rung deployment against its config. Sends no transaction and needs no key.
#   scripts/pilot-preflight.sh [deployments/bsc.json]
#   env: RUNG_RPC overrides the config rpc.
#        EXPECT_REGISTRY, EXPECT_SIGNER, EXPECT_OWNER: addresses you took from outside the deployment JSON (the
#        Agent ID announcement, BscScan, the SPACE ID team). Each one that is set must equal what the chain says;
#        without them the config's own pin is the only reference.
# Asserts the five pilot constants on the deployed contract, that join() and distinctHandles() answer, that its registry and USDT are the ones in the
# config, and that the registry's live signer is the pinned one; prints the pool size 4 USDT of exposure per
# Agent ID needs. Exits non-zero on any miss.
set -euo pipefail
export FOUNDRY_DISABLE_NIGHTLY_WARNING=1
cd "$(dirname "$0")/.."
CONFIG=${1:-deployments/bsc.json}
[ -f "$CONFIG" ] || { echo "FAIL: no config at $CONFIG"; exit 1; }
cfg() { node -e "const c=require('./$CONFIG');const v=c[process.argv[1]];if(v===undefined){process.exit(3)}console.log(v)" "$1"; }
RUNG=$(cfg rung); AGENT_ID=$(cfg agentId); USDT=$(cfg usdt); SIGNER=$(cfg signer) || { echo "FAIL: $CONFIG pins no signer (redeploy with the current Deploy.s.sol, or add it)"; exit 1; }
CHAIN=$(cfg chainId)
RPC=${RUNG_RPC:-$(cfg rpc)}
fails=0
ok() { echo "PASS: $*"; }
bad() { echo "FAIL: $*"; fails=$((fails + 1)); }
# is <name> <actual> <expected> <message>
is() { if [ "$(echo "$2" | tr A-F a-f)" = "$(echo "$3" | tr A-F a-f)" ]; then ok "$4 ($2)"; else bad "$4 (got $2, expected $3)"; fi; }
call() { cast call --rpc-url "$RPC" "$@" | awk '{print $1}'; }

echo "preflight: $CONFIG, Rung $RUNG via $RPC"
is chain "$(cast chain-id --rpc-url "$RPC")" "$CHAIN" "RPC chain id matches the config"
[ "$(cast code --rpc-url "$RPC" "$RUNG" | wc -c)" -gt 10 ] && ok "contract code exists at $RUNG" || { bad "no contract code at $RUNG"; echo "PREFLIGHT FAIL ($fails)"; exit 1; }

is max "$(call "$RUNG" 'MAX_LINE()(uint256)')" 4000000000000000000 "MAX_LINE is 4 USDT"
is first "$(call "$RUNG" 'FIRST_LINE()(uint256)')" 1000000000000000000 "first line is 1 USDT"
is min "$(call "$RUNG" 'MIN_BORROW()(uint256)')" 100000000000000000 "minimum loan is 0.1 USDT"
is term "$(call "$RUNG" 'TERM()(uint256)')" 259200 "backer lock and loan term are 72 h (259200 s)"
is hold "$(call "$RUNG" 'MIN_HOLD()(uint256)')" 86400 "MIN_HOLD is 24 h (86400 s)"
# join(): the free first step. A wallet with no Agent ID must be refused with NoAgentId, which only a contract that has join() can answer.
HANDLES=$(call "$RUNG" 'distinctHandles()(uint256)' 2>/dev/null) && ok "distinctHandles() reads $HANDLES" || bad "no distinctHandles() on the contract"
JOIN=$(cast call --rpc-url "$RPC" --from 0x000000000000000000000000000000000000dEaD "$RUNG" 'join()' 2>&1 || true)
echo "$JOIN" | grep -qE "$(cast sig 'NoAgentId()')|NoAgentId" && ok "join() exists and refuses a wallet without an Agent ID" || bad "join() did not answer NoAgentId: $JOIN"
is registry "$(call "$RUNG" 'agentId()(address)')" "$AGENT_ID" "Rung's registry is the config's Agent ID"
is usdt "$(call "$RUNG" 'usdt()(address)')" "$USDT" "Rung lends the config's USDT"
is signer "$(call "$AGENT_ID" 'signer()(address)')" "$SIGNER" "the registry's live signer is the pinned signer"
[ "$(cast code --rpc-url "$RPC" "$AGENT_ID" | wc -c)" -gt 10 ] && ok "the registry has code at $AGENT_ID" || bad "no contract code at the registry $AGENT_ID"
[ "$(cast code --rpc-url "$RPC" "$(call "$RUNG" 'agentId()(address)')" | wc -c)" -gt 10 ] && ok "the registry Rung points at has code" || bad "no contract code at the registry Rung points at"
OWNER=$(call "$AGENT_ID" 'owner()(address)'); PENDING=$(call "$AGENT_ID" 'pendingOwner()(address)')
if [ -n "${EXPECT_REGISTRY:-}" ]; then
  is expreg "$AGENT_ID" "$EXPECT_REGISTRY" "config registry equals EXPECT_REGISTRY"
  is expregc "$(call "$RUNG" 'agentId()(address)')" "$EXPECT_REGISTRY" "Rung's registry equals EXPECT_REGISTRY"
else echo "info: EXPECT_REGISTRY not set, the registry is only checked against the config"; fi
if [ -n "${EXPECT_SIGNER:-}" ]; then
  is expsig "$(call "$AGENT_ID" 'signer()(address)')" "$EXPECT_SIGNER" "registry signer equals EXPECT_SIGNER"
  is expsigc "$SIGNER" "$EXPECT_SIGNER" "config's pinned signer equals EXPECT_SIGNER"
else echo "info: EXPECT_SIGNER not set, the signer is only checked against the config pin"; fi
if [ -n "${EXPECT_OWNER:-}" ]; then is expown "$OWNER" "$EXPECT_OWNER" "registry owner equals EXPECT_OWNER"
else echo "info: EXPECT_OWNER not set, the owner is not checked"; fi
echo "info: registry owner $OWNER, pending owner $PENDING (owner can mint handles and rotate the signer)"

MAX=$(call "$RUNG" 'MAX_LINE()(uint256)'); CASH=$(call "$RUNG" 'nav()(uint256)')
node -e "
const max=BigInt(process.argv[1]), nav=BigInt(process.argv[2]), u=10n**18n;
const f=(v)=>{const s=(v%u).toString().padStart(18,'0').replace(/0+$/,'');return (v/u)+(s?'.'+s:'')};
console.log('exposure: one Agent ID can hold '+f(max)+' USDT of loans at the top rung');
for (const n of [5n,10n,50n]) console.log('exposure: '+n+' Agent IDs at the top rung need a '+f(n*max)+' USDT pool');
console.log('exposure: pool now '+f(nav)+' USDT covers '+(nav/max)+' Agent IDs at the top rung; the 20 USDT pilot covers '+(20n*u/max)+'');
" "$MAX" "$CASH"

[ "$fails" -eq 0 ] && echo "PREFLIGHT PASS" || { echo "PREFLIGHT FAIL ($fails)"; exit 1; }
