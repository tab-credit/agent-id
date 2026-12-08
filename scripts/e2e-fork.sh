#!/usr/bin/env bash
# End-to-end on a local fork of BNB Chain mainnet, against the live Agent ID contract and the real BSC USDT.
# Deploys Rung, a backer funds the pool, real Agent ID holders borrow and repay with the exact calldata the
# CLI hands to \`baw contract-call\`, a loan goes unpaid and is written off, and every post-condition is
# checked. Exits non-zero on any miss. KEEP=1 skips the time warp and leaves the seeded fork running.
set -euo pipefail
export FOUNDRY_DISABLE_NIGHTLY_WARNING=1
cd "$(dirname "$0")/.."
ROOT=$(pwd)
FORK_URL=${BSC_RPC_URL:-https://bsc-mainnet.public.blastapi.io}
PORT=${PORT:-8547}
RPC=http://127.0.0.1:$PORT
# anvil's built-in dev accounts (public test keys, fork-only)
DEPLOYER_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
BACKER=0x70997970C51812dc3A010C7d01b50e0d17dc79C8
KEEPER=0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC
AGENT_ID=0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F
USDT=0x55d398326f99059fF775485246999027B3197955
USDT_WHALE=${USDT_WHALE:-0xF977814e90dA44bFA03b6295A0616a897441aceC}
BACKER2=0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65
HOLDER_A=0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D
HOLDER_B=0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24
HOLDER_C=0x23eb54721e7434181dD69f312Dd1C74bb5Fe4A45
FARMER=0x000000000000000000000000000000000000bEEF
CLI="node skill/rung/scripts/rung.mjs"

# public fork RPCs rate limit: pace the requests and back off instead of failing the run
anvil --fork-url "$FORK_URL" --chain-id 31337 --port $PORT --silent --retries 12 --fork-retry-backoff 1500 --compute-units-per-second 100 &
ANVIL=$!
trap 'kill $ANVIL 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do cast block-number --rpc-url $RPC >/dev/null 2>&1 && break; sleep 0.5; done
echo "fork head: $(cast block-number --rpc-url $RPC) (forked from BNB Chain mainnet via $FORK_URL)"

step() { echo; echo "== $*"; }
die() { echo "FAIL: $*"; exit 1; }
# check <actual> <expected> <message>: a failed check stops the script (a bare [ ] && ok would not under set -e)
check() { if [ "$1" = "$2" ]; then echo "PASS: $3"; else die "$3 (got $1, expected $2)"; fi; }
# whole USDT to 18-decimal wei as a string: bash arithmetic is 64-bit and wraps at 9.2 USDT
w() { echo "${1}000000000000000000"; }
unlock() { cast rpc --rpc-url $RPC anvil_impersonateAccount "$1" >/dev/null; cast rpc --rpc-url $RPC anvil_setBalance "$1" 0x8AC7230489E80000 >/dev/null; }
usdt() { cast call --rpc-url $RPC $USDT 'balanceOf(address)(uint256)' "$1" | awk '{print $1}'; }
rung() { cast call --rpc-url $RPC $RUNG "$@" | awk '{print $1}'; }
delta() { node -e "console.log((BigInt('$2')-BigInt('$1')).toString())"; }
jget() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(process.argv[1].split('.').reduce((o,k)=>o[k],JSON.parse(s))))" "$1"; }
send() { cast send --rpc-url $RPC --unlocked --from "$@" >/dev/null; }
# the CLI must refuse with exit 2 and say why
refused() { local rc=0; "$@" || rc=$?; check "$rc" 2 "CLI refuses ($*)"; }
# the chain must revert
warp() { cast rpc --rpc-url $RPC evm_increaseTime "$1" >/dev/null && cast rpc --rpc-url $RPC evm_mine >/dev/null; }
# the chain must refuse this call with this exact custom error: revertsWith <error signature> <from> <function>
revertsWith() { local out; out=$(cast call --rpc-url $RPC --from "$2" $RUNG "$3" 2>&1 || true); if echo "$out" | grep -qE "$(cast sig "$1")|${1%%(*}"; then echo "PASS: contract reverts $1"; else die "expected $1, got: $out"; fi; }
count() { rung 'distinctHandles()(uint256)'; }
reverts() { if send "$@" >/dev/null 2>&1; then die "tx went through: $*"; else echo "PASS: contract reverts"; fi; }

step "deploy Rung"
(cd contracts && forge script script/Deploy.s.sol --rpc-url $RPC --private-key $DEPLOYER_KEY --broadcast >/dev/null)
RUNG=$(node -e "console.log(require('$ROOT/deployments/31337.json').rung)")
echo "Rung: $RUNG"
check "$(cast call --rpc-url $RPC $RUNG 'agentId()(address)')" "$AGENT_ID" "points at live Agent ID $AGENT_ID"
check "$(cast call --rpc-url $RPC $RUNG 'usdt()(address)')" "$USDT" "lends real BSC USDT $USDT"
export RUNG_ADDRESS=$RUNG RUNG_RPC=$RPC

step "launch preflight on the fresh deployment (read only)"
EXPECT_REGISTRY=$AGENT_ID RUNG_RPC=$RPC ./scripts/pilot-preflight.sh deployments/31337.json
if EXPECT_SIGNER=0x000000000000000000000000000000000000dEaD RUNG_RPC=$RPC ./scripts/pilot-preflight.sh deployments/31337.json >/dev/null; then die "preflight passed with a wrong EXPECT_SIGNER"; else echo "PASS: preflight fails on a wrong EXPECT_SIGNER"; fi

step "holders A and C join for gas only, before the pool holds a cent, with the CLI's calldata"
check "$(count)" 0 "nobody on Rung yet"
unlock $HOLDER_A; unlock $HOLDER_C
$CLI join --from $HOLDER_C
JOIN=$($CLI join --from $HOLDER_C --json | jget inputData)
C0=$(usdt $HOLDER_C)
send $HOLDER_C $RUNG $JOIN
check "$(count)" 1 "C counted"
check "$(rung 'joinedOf(address)(bool)' $HOLDER_C)" true "C is recorded as joined"
check "$(usdt $HOLDER_C)" "$C0" "joining moved no USDT"
check "$(rung 'lineOf(address)(uint256)' $HOLDER_C)" 1000000000000000000 "joining left the line at 1 USDT"
send $HOLDER_A $RUNG $JOIN
check "$(count)" 2 "A counted"
check "$(rung 'borrowers()(uint256)')" 0 "a join is not a borrow"
refused $CLI join --from $HOLDER_C
reverts $HOLDER_C $RUNG $JOIN
revertsWith 'AlreadyJoined()' $HOLDER_C 'join()'
check "$(count)" 2 "a second join counts nothing"
refused $CLI join --from $FARMER
revertsWith 'NoAgentId()' $FARMER 'join()'

step "the agent brief generated from the deployment carries the same calldata the CLI builds"
BRIEF=$(node web/agent-brief.mjs deployments/31337.json)
has() { if echo "$BRIEF" | grep -qF -- "--to $(echo $1 | tr A-F a-f) --value 0 --inputData $2 --json"; then echo "PASS: brief has $3"; else die "brief is missing $3"; fi; }
has $RUNG $JOIN "join"

step "backer funds the pool with 300 USDT (exact approval)"
unlock $USDT_WHALE; unlock $BACKER
send $USDT_WHALE $USDT 'transfer(address,uint256)' $BACKER $(w 300)
send $BACKER $USDT 'approve(address,uint256)' $RUNG $(w 300)
send $BACKER $RUNG 'fund(uint256)' $(w 300)
check "$(rung 'nav()(uint256)')" 300000000000000000000 "pool NAV is 300 USDT"
check "$(rung 'shares(address)(uint256)' $BACKER)" 300000000000000000000 "backer holds 300e18 shares (first deposit 1:1)"
check "$(usdt $RUNG)" 300000000000000000000 "the contract holds 300 USDT"
$CLI pool

step "holder A asks for credit (CLI)"
$CLI status --for $HOLDER_A
$CLI borrow 1 --from $HOLDER_A
INPUT=$($CLI borrow 1 --from $HOLDER_A --json | jget inputData)
echo "inputData: $INPUT"

has $RUNG $INPUT "borrow 1 USDT"

step "holder A sends exactly that calldata (what baw contract-call execute broadcasts)"
A0=$(usdt $HOLDER_A)
send $HOLDER_A $RUNG $INPUT
check "$(delta $A0 $(usdt $HOLDER_A))" 1000000000000000000 "holder A received exactly 1 USDT"
check "$(rung 'statusOf(address)(uint8)' $HOLDER_A)" 1 "status HasLoan"
check "$(count)" 2 "A joined, then borrowed: still counted once"
$CLI status --for $HOLDER_A

step "second borrow while the first is open"
refused $CLI borrow 1 --from $HOLDER_A
reverts $HOLDER_A $RUNG $INPUT

step "holder A repays straight away: the CLI says it would close the loan without climbing"
$CLI repay --from $HOLDER_A
check "$($CLI repay --from $HOLDER_A --json | jget effect | cut -c1-18)" "too early to climb" "CLI warns an instant repay does not climb"

step "holder A holds the loan 24 hours, then repays on time: exact approve, then repay (CLI prints both)"
warp $((24 * 3600))
$CLI repay --from $HOLDER_A
REPAY=$($CLI repay --from $HOLDER_A --json)
APPROVE_TO=$(echo "$REPAY" | jget steps.0.to); APPROVE_DATA=$(echo "$REPAY" | jget steps.0.inputData)
REPAY_TO=$(echo "$REPAY" | jget steps.1.to); REPAY_DATA=$(echo "$REPAY" | jget steps.1.inputData)
has $APPROVE_TO $APPROVE_DATA "the exact 1 USDT approval"
has $REPAY_TO $REPAY_DATA "repay"
check "$APPROVE_TO" "$(echo $USDT | tr A-F a-f)" "step 1 targets the USDT contract"
check "$REPAY_TO" "$(echo $RUNG | tr A-F a-f)" "step 2 targets Rung"
send $HOLDER_A $APPROVE_TO $APPROVE_DATA
check "$(cast call --rpc-url $RPC $USDT 'allowance(address,address)(uint256)' $HOLDER_A $RUNG | awk '{print $1}')" 1000000000000000000 "approval is exactly 1 USDT, not unlimited"
send $HOLDER_A $REPAY_TO $REPAY_DATA
check "$(usdt $HOLDER_A)" "$A0" "holder A is back to $A0 USDT: the loan cost nothing"
check "$(cast call --rpc-url $RPC $USDT 'allowance(address,address)(uint256)' $HOLDER_A $RUNG | awk '{print $1}')" 0 "allowance spent to 0"
check "$(rung 'lineOf(address)(uint256)' $HOLDER_A)" 2000000000000000000 "line doubled to 2 USDT"
check "$(rung 'nav()(uint256)')" 300000000000000000000 "pool NAV still 300 USDT"
$CLI status --for $HOLDER_A

step "holder A borrows the full 2 USDT line (the rung that climbs to 4 when repaid on time)"
$CLI borrow 2 --from $HOLDER_A
INPUT2=$($CLI borrow 2 --from $HOLDER_A --json | jget inputData)
A2=$(usdt $HOLDER_A)
send $HOLDER_A $RUNG $INPUT2
check "$(delta $A2 $(usdt $HOLDER_A))" 2000000000000000000 "holder A received exactly 2 USDT"

step "holder B asks for more than the first line, then borrows 1 USDT"
unlock $HOLDER_B
refused $CLI borrow 3 --from $HOLDER_B
refused $CLI borrow 0.05 --from $HOLDER_B
reverts $HOLDER_B $RUNG 'borrow(uint256)' 50000000000000000
INPUTB=$($CLI borrow 1 --from $HOLDER_B --json | jget inputData)
B0=$(usdt $HOLDER_B)
send $HOLDER_B $RUNG $INPUTB
check "$(delta $B0 $(usdt $HOLDER_B))" 1000000000000000000 "holder B received exactly 1 USDT"
check "$(count)" 3 "B's first borrow counted without a join"

step "holder B joins after borrowing: recorded, not counted twice"
send $HOLDER_B $RUNG $JOIN
check "$(rung 'joinedOf(address)(bool)' $HOLDER_B)" true "B is recorded as joined"
check "$(count)" 3 "still 3 handles on Rung"

step "wallet without Agent ID"
unlock $FARMER
$CLI status --for $FARMER
refused $CLI borrow 1 --from $FARMER
reverts $FARMER $RUNG $INPUT
check "$(rung 'statusOf(address)(uint8)' $FARMER)" 4 "status NoAgentId"

step "feed and pool (CLI)"
$CLI feed
$CLI pool
check "$(rung 'nav()(uint256)')" 300000000000000000000 "pool NAV 300 USDT with 3 out in loans"

if [ "${KEEP:-0}" = "1" ]; then
  echo; echo "E2E PASS (time warp skipped so loans stay open)"
  echo "RUNG_ADDRESS=$RUNG"
  echo "fork kept running at $RPC (Rung $RUNG)"
  echo "  holder A $HOLDER_A: line 2 USDT, open loan 2 USDT"
  echo "  holder B $HOLDER_B: open loan 1 USDT"
  echo "  no Agent ID $FARMER; backer $BACKER holds 300e18 shares; Ctrl-C to stop"
  wait $ANVIL
fi

step "73 hours pass; holder B does not repay; the overdue loans leave NAV by themselves, then anyone writes B's off"
cast rpc --rpc-url $RPC evm_increaseTime $((73 * 3600 + 1)) >/dev/null && cast rpc --rpc-url $RPC evm_mine >/dev/null
check "$(rung 'statusOf(address)(uint8)' $HOLDER_B)" 2 "B is Overdue"
check "$(rung 'statusOf(address)(uint8)' $HOLDER_A)" 2 "A's open loan is Overdue too"
check "$(rung 'nav()(uint256)')" 297000000000000000000 "pool NAV is 297 USDT before any writeOff: the 3 USDT past due left the books within the hour"
check "$(rung 'totalOutstanding()(uint256)')" 3000000000000000000 "stats still show 3 USDT open"
unlock $KEEPER
send $KEEPER $RUNG 'writeOff(address)' $HOLDER_B
check "$(rung 'statusOf(address)(uint8)' $HOLDER_B)" 3 "B is Frozen"
check "$(rung 'nav()(uint256)')" 297000000000000000000 "pool NAV stays 297 USDT after the writeOff: no double count"
check "$(rung 'totalOutstanding()(uint256)')" 2000000000000000000 "B's dollar left the open stats, A's 2 USDT is still open"
$CLI status --for $HOLDER_B
refused $CLI borrow 1 --from $HOLDER_B
reverts $HOLDER_B $RUNG $INPUTB
reverts $KEEPER $RUNG 'writeOff(address)' $HOLDER_B
refused $CLI join --from $HOLDER_B
revertsWith 'HandleFrozen()' $HOLDER_B 'join()'
check "$(count)" 3 "a frozen handle adds nothing"

step "final state (CLI)"
$CLI feed
$CLI pool
POOL=$($CLI pool --json)
check "$(echo "$POOL" | jget borrowers)" 2 "2 Agent ID borrowers"
check "$(echo "$POOL" | jget distinctHandles)" 3 "3 Agent IDs on Rung"
check "$($CLI feed --json | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).events.filter(e=>e.kind==='joined').length))")" 3 "feed shows 3 joins"
check "$(echo "$POOL" | jget frozenCount)" 1 "1 frozen Agent ID"
check "$(echo "$POOL" | jget repaidOnTime)" 1 "1 loan repaid on time"
check "$(echo "$POOL" | jget loans)" 3 "3 loans made"
check "$(echo "$POOL" | jget nav)" 297 "CLI reads NAV 297 USDT"

step "backer lock: a second backer funds 10 USDT, the 72 hour lock holds, a second fund restarts it, then the exit pays out"
unlock $BACKER2
send $USDT_WHALE $USDT 'transfer(address,uint256)' $BACKER2 $(w 15)
send $BACKER2 $USDT 'approve(address,uint256)' $RUNG $(w 10)
send $BACKER2 $RUNG 'fund(uint256)' $(w 10)
TS1=$(cast block latest --rpc-url $RPC --field timestamp)
check "$(rung 'lockedUntil(address)(uint64)' $BACKER2)" $((TS1 + 72 * 3600)) "lock runs 72 hours from the fund"
SH1=$(rung 'shares(address)(uint256)' $BACKER2)
# a locked withdraw must revert with the Locked error itself, not for some other reason
locked() { local out; out=$(cast call --rpc-url $RPC --from $BACKER2 $RUNG 'withdraw(uint256)' "$1" 2>&1 || true); echo "$out" | grep -q "$(cast sig 'Locked(uint256)')" && echo locked || echo "other: $out"; }
check "$(locked $SH1)" locked "withdraw at 0h reverts with Locked"
warp $((71 * 3600))
check "$(locked $SH1)" locked "withdraw at 71h reverts with Locked"
reverts $BACKER2 $RUNG 'withdraw(uint256)' $SH1
send $BACKER2 $USDT 'approve(address,uint256)' $RUNG $(w 5)
send $BACKER2 $RUNG 'fund(uint256)' $(w 5)
TS2=$(cast block latest --rpc-url $RPC --field timestamp)
check "$(rung 'lockedUntil(address)(uint64)' $BACKER2)" $((TS2 + 72 * 3600)) "the second fund restarts the lock from now"
SH=$(rung 'shares(address)(uint256)' $BACKER2)
warp $((2 * 3600))
check "$(locked $SH)" locked "73h after the first fund, 2h after the second: still Locked"
warp $((71 * 3600))
TOT=$(rung 'totalShares()(uint256)'); NAV=$(rung 'nav()(uint256)')
WANT=$(node -e "console.log((BigInt('$SH')*(BigInt('$NAV')+1n)/(BigInt('$TOT')+1n)).toString())")
U0=$(usdt $BACKER2)
send $BACKER2 $RUNG 'withdraw(uint256)' $SH
check "$(delta $U0 $(usdt $BACKER2))" "$WANT" "backer exits all shares and receives exactly their pro-rata value ($WANT wei)"
check "$(rung 'shares(address)(uint256)' $BACKER2)" 0 "backer holds no shares after the exit"
check "$(node -e "const d=BigInt('$WANT');console.log(d>14000000000000000000n&&d<=15000000000000000000n)")" true "payout is at most the 15 USDT funded and within 1 USDT of it: shares were bought at the post-loss price"

step "pilot report (CLI, read only): the numbers the pilot's kill-shot decision reads"
export RUNG_DEPLOY_BLOCK=$(node -e "console.log(require('$ROOT/deployments/31337.json').deployBlock)")
$CLI pilot-report
REPORT=$($CLI pilot-report --json)
check "$(echo "$REPORT" | jget loansIssued)" 3 "report: 3 loans issued (A 1, A 2, B 1)"
check "$(echo "$REPORT" | jget totalBorrowed)" 4 "report: 4 USDT borrowed in total"
check "$(echo "$REPORT" | jget repaidOnTime)" 1 "report: 1 loan repaid on time"
check "$(echo "$REPORT" | jget onTimeRatePercent)" 33.3 "report: on-time repay rate 33.3 percent (1 of 3)"
check "$(echo "$REPORT" | jget meetsBar)" true "report: clears the 30 percent pilot bar"
check "$(echo "$REPORT" | jget writtenOffCount)" 1 "report: 1 written off (holder B)"
check "$(echo "$REPORT" | jget writtenOffUsdt)" 1 "report: 1 USDT written off"
check "$(echo "$REPORT" | jget nav | cut -c1-3)" 297 "report: NAV 297 USDT"
check "$(echo "$REPORT" | jget adminMinted.length)" 0 "report: no owner-minted handle yet"
check "$(echo "$REPORT" | jget signerChanges)" 0 "report: no signer rotation yet"
OWNER=$(cast call --rpc-url $RPC $AGENT_ID 'owner()(address)')
check "$(echo "$REPORT" | jget ownerKey | tr A-F a-f)" "$(echo $OWNER | tr A-F a-f)" "report reads the live Agent ID owner key"
check "$(echo "$REPORT" | jget signerKey | tr A-F a-f)" "$(cast call --rpc-url $RPC $AGENT_ID 'signer()(address)' | tr A-F a-f)" "report reads the live Agent ID signer key"

step "the fresh-handle risk (M3): the owner key cannot re-handle a defaulter's wallet, but can hand a new wallet a clean line, and the report sees it"
FRESH=0x000000000000000000000000000000000000f2e5
unlock $OWNER
reverts $OWNER $AGENT_ID 'adminRegister(string,address)' pilotfreshb $HOLDER_B
check "$(rung 'lineOf(address)(uint256)' $FRESH)" 0 "the new wallet has no line before it has a handle"
send $OWNER $AGENT_ID 'adminRegister(string,address)' pilotfresh1 $FRESH
check "$(rung 'lineOf(address)(uint256)' $FRESH)" 1000000000000000000 "the owner-minted handle starts at a clean 1 USDT line"
$CLI pilot-report
REPORT=$($CLI pilot-report --json)
check "$(echo "$REPORT" | jget adminMinted.length)" 1 "report: 1 owner-minted handle"
check "$(echo "$REPORT" | jget adminMinted.0.agentId)" pilotfresh1.ai "report names the handle"
check "$(echo "$REPORT" | jget adminMinted.0.address)" "$(echo $FRESH | tr A-F a-f)" "report names the wallet"
check "$(echo "$REPORT" | jget adminMinted.0.rungStatus)" CanBorrow "report shows the minted wallet can borrow"
check "$(echo "$REPORT" | jget signerChanges)" 0 "report: still no signer rotation"
send $OWNER $AGENT_ID 'setSigner(address)' $KEEPER
if RUNG_RPC=$RPC ./scripts/pilot-preflight.sh deployments/31337.json >/dev/null; then die "preflight still passes after the registry signer was rotated"; else echo "PASS: preflight fails once the registry signer is rotated away from the pinned one"; fi
REPORT=$($CLI pilot-report --json)
check "$(echo "$REPORT" | jget signerChanges)" 1 "report counts a signer rotation"

echo; echo "E2E PASS"
# KEEP_END=1 leaves the fork running in its final state (A overdue, B frozen) for scripts/e2e-web.sh
if [ "${KEEP_END:-0}" = "1" ]; then echo "RUNG_ADDRESS=$RUNG"; echo "FORK_READY $RPC"; wait $ANVIL; fi
