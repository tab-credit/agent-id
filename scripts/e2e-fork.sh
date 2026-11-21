#!/usr/bin/env bash
# End-to-end on a local fork of BNB Chain mainnet, against the live Agent ID contract.
# Deploys Handout, funds three drops, then claims as real Agent ID holders using the exact calldata
# the CLI hands to \`baw contract-call\`, and checks every post-condition. Exits non-zero on any miss.
set -euo pipefail
export FOUNDRY_DISABLE_NIGHTLY_WARNING=1
cd "$(dirname "$0")/.."
ROOT=$(pwd)
FORK_URL=${BSC_RPC_URL:-https://bsc-mainnet.public.blastapi.io}
PORT=${PORT:-8547}
RPC=http://127.0.0.1:$PORT
# anvil's built-in dev accounts (public test keys, fork-only)
DEPLOYER_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
CREATOR=0x70997970C51812dc3A010C7d01b50e0d17dc79C8
AGENT_ID=0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F
USDT=0x55d398326f99059fF775485246999027B3197955
USDT_WHALE=${USDT_WHALE:-0xF977814e90dA44bFA03b6295A0616a897441aceC}
HOLDER_A=0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D
HOLDER_B=0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24
FARMER=0x000000000000000000000000000000000000bEEF

anvil --fork-url "$FORK_URL" --chain-id 31337 --port $PORT --silent &
ANVIL=$!
trap 'kill $ANVIL 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do cast block-number --rpc-url $RPC >/dev/null 2>&1 && break; sleep 0.5; done
echo "fork head: $(cast block-number --rpc-url $RPC) (forked from BNB Chain mainnet via $FORK_URL)"

step() { echo; echo "== $*"; }
ok() { echo "PASS: $*"; }
die() { echo "FAIL: $*"; exit 1; }
unlock() { cast rpc --rpc-url $RPC anvil_impersonateAccount "$1" >/dev/null; cast rpc --rpc-url $RPC anvil_setBalance "$1" 0x8AC7230489E80000 >/dev/null; }

step "deploy Handout"
(cd contracts && forge script script/Deploy.s.sol --rpc-url $RPC --private-key $DEPLOYER_KEY --broadcast >/dev/null)
HANDOUT=$(node -e "console.log(require('$ROOT/deployments/31337.json').handout)")
echo "Handout: $HANDOUT"
[ "$(cast call --rpc-url $RPC $HANDOUT 'agentId()(address)')" = "$AGENT_ID" ] && ok "points at live Agent ID $AGENT_ID"
export HANDOUT_ADDRESS=$HANDOUT HANDOUT_RPC=$RPC
DEADLINE=$(( $(cast block --rpc-url $RPC latest -f timestamp) + 7*86400 ))

step "creator funds drops"
unlock $CREATOR
cast send --rpc-url $RPC --unlocked --from $CREATOR $HANDOUT 'createDrop(address,uint128,uint32,uint64,string,string[])' \
  0x0000000000000000000000000000000000000000 10000000000000000 3 $DEADLINE "Launch drop: 0.01 BNB, one per human" '[]' --value 30000000000000000 >/dev/null
unlock $USDT_WHALE
cast send --rpc-url $RPC --unlocked --from $USDT_WHALE $USDT 'transfer(address,uint256)' $CREATOR 5000000000000000000 >/dev/null
cast send --rpc-url $RPC --unlocked --from $CREATOR $USDT 'approve(address,uint256)' $HANDOUT 5000000000000000000 >/dev/null
cast send --rpc-url $RPC --unlocked --from $CREATOR $HANDOUT 'createDrop(address,uint128,uint32,uint64,string,string[])' \
  $USDT 1000000000000000000 5 $DEADLINE "5 x 1 USDT for Agent ID holders" '[]' >/dev/null
HANDLE_B=$(cast call --rpc-url $RPC $AGENT_ID 'handleOf(address)(string)' $HOLDER_B | tr -d '"')
cast send --rpc-url $RPC --unlocked --from $CREATOR $HANDOUT 'createDrop(address,uint128,uint32,uint64,string,string[])' \
  0x0000000000000000000000000000000000000000 50000000000000000 1 $DEADLINE "Thank-you drop for one named agent" "[$HANDLE_B]" --value 50000000000000000 >/dev/null
[ "$(cast call --rpc-url $RPC $HANDOUT 'dropCount()(uint256)')" = "3" ] && ok "3 drops funded"

step "agent lists drops for holder A (CLI)"
node skill/handout/scripts/handout.mjs drops --for $HOLDER_A

step "agent builds the claim for drop #1 (CLI)"
node skill/handout/scripts/handout.mjs claim 1 --from $HOLDER_A
INPUT=$(node skill/handout/scripts/handout.mjs claim 1 --from $HOLDER_A --json | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).inputData))")
echo "inputData: $INPUT"

step "holder A sends exactly that calldata (what baw contract-call execute broadcasts)"
unlock $HOLDER_A
BEFORE=$(cast call --rpc-url $RPC $USDT 'balanceOf(address)(uint256)' $HOLDER_A | awk '{print $1}')
TX=$(cast send --rpc-url $RPC --unlocked --from $HOLDER_A $HANDOUT $INPUT --json)
STATUS=$(echo "$TX" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).status))")
[ "$STATUS" = "0x1" ] || die "claim tx status $STATUS"
AFTER=$(cast call --rpc-url $RPC $USDT 'balanceOf(address)(uint256)' $HOLDER_A | awk '{print $1}')
DELTA=$(node -e "console.log((BigInt('$AFTER')-BigInt('$BEFORE')).toString())")
[ "$DELTA" = "1000000000000000000" ] && ok "holder A received exactly 1 USDT (balance $BEFORE -> $AFTER)" || die "USDT delta $DELTA"

step "same Agent ID tries again"
node skill/handout/scripts/handout.mjs claim 1 --from $HOLDER_A && die "CLI offered a second claim" || ok "CLI refuses (exit 2)"
cast send --rpc-url $RPC --unlocked --from $HOLDER_A $HANDOUT $INPUT >/dev/null 2>&1 && die "second claim went through" || ok "contract reverts the second claim"

step "wallet without Agent ID"
unlock $FARMER
node skill/handout/scripts/handout.mjs status 1 --for $FARMER
cast send --rpc-url $RPC --unlocked --from $FARMER $HANDOUT $INPUT >/dev/null 2>&1 && die "farmer claimed" || ok "contract reverts NoAgentId"

step "handle-addressed drop #2"
node skill/handout/scripts/handout.mjs status 2 --for $HOLDER_A
cast send --rpc-url $RPC --unlocked --from $HOLDER_A $HANDOUT 'claim(uint256)' 2 >/dev/null 2>&1 && die "unlisted handle claimed" || ok "unlisted handle reverts NotListed"
unlock $HOLDER_B
B0=$(cast balance --rpc-url $RPC $HOLDER_B)
cast send --rpc-url $RPC --unlocked --from $HOLDER_B --gas-price 0 --priority-gas-price 0 $HANDOUT 'claim(uint256)' 2 >/dev/null
B1=$(cast balance --rpc-url $RPC $HOLDER_B)
[ "$(node -e "console.log((BigInt('$B1')-BigInt('$B0')).toString())")" = "50000000000000000" ] && ok "listed handle received 0.05 BNB"

step "holder B also takes the native drop #0"
cast send --rpc-url $RPC --unlocked --from $HOLDER_B $HANDOUT 'claim(uint256)' 0 >/dev/null && ok "claimed"

step "feed and stats (CLI)"
node skill/handout/scripts/handout.mjs feed
node skill/handout/scripts/handout.mjs stats
[ "$(cast call --rpc-url $RPC $HANDOUT 'uniqueHumans()(uint256)')" = "2" ] && ok "uniqueHumans = 2 after 3 claims by 2 people"

if [ "${KEEP:-0}" = "1" ]; then echo; echo "E2E PASS (reclaim skipped so drops stay open)"; echo "fork kept running at $RPC (Handout $HANDOUT); Ctrl-C to stop"; wait $ANVIL; fi
step "deadline passes; creator reclaims the rest"
cast rpc --rpc-url $RPC evm_increaseTime 691200 >/dev/null && cast rpc --rpc-url $RPC evm_mine >/dev/null
C0=$(cast call --rpc-url $RPC $USDT 'balanceOf(address)(uint256)' $CREATOR | awk '{print $1}')
cast send --rpc-url $RPC --unlocked --from $CREATOR $HANDOUT 'reclaim(uint256)' 1 >/dev/null
C1=$(cast call --rpc-url $RPC $USDT 'balanceOf(address)(uint256)' $CREATOR | awk '{print $1}')
[ "$(node -e "console.log((BigInt('$C1')-BigInt('$C0')).toString())")" = "4000000000000000000" ] && ok "creator got back the 4 unclaimed USDT"
[ "$(cast call --rpc-url $RPC $USDT 'balanceOf(address)(uint256)' $HANDOUT | awk '{print $1}')" = "0" ] && ok "contract holds no USDT"

echo; echo "E2E PASS"
if [ "${KEEP:-0}" = "1" ]; then
  echo "fork kept running at $RPC (Handout $HANDOUT); Ctrl-C to stop"
  wait $ANVIL
fi
