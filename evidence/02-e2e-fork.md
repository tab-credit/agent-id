# End-to-end on a BNB Chain mainnet fork

Command: `./scripts/e2e-fork.sh` (exit 0). anvil forks `https://bsc-mainnet.public.blastapi.io` at head block 135039676 on 2026-11-22. The pool is funded by a backer with 300 USDT of the real BSC USDT. Holders A and B are real Agent ID addresses impersonated on the fork and send the exact calldata `skill/rung/scripts/rung.mjs` prints for `baw contract-call`. The wallet without an Agent ID is a fresh address. Holder A's instant repay is flagged by the CLI as closing the loan without climbing; after a 24 hour hold the on-time repay doubles the line (1 then 2 USDT). A 0.05 USDT loan is refused by the CLI and reverts on chain; after 73 hours the unpaid loans are out of NAV before anyone calls writeOff. Every line starting PASS is a checked post-condition; any miss exits non-zero.

```
fork head: 135039676 (forked from BNB Chain mainnet via https://bsc-mainnet.public.blastapi.io)

== deploy Rung
Warning: Detected artifacts built from source files that no longer exist. Run `forge clean` to make sure builds are in sync with project files.
 - /Users/kamal/Desktop/scout/agent-id-hackathon-28ac57/contracts/test/Handout.fork.t.sol
 - /Users/kamal/Desktop/scout/agent-id-hackathon-28ac57/contracts/src/Handout.sol
Rung: 0x622dC44f00BD1134D7387cA3e0D0728c93D7c7a8
PASS: points at live Agent ID 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F
PASS: lends real BSC USDT 0x55d398326f99059fF775485246999027B3197955

== backer funds the pool with 300 USDT (exact approval)
PASS: pool NAV is 300 USDT
PASS: backer holds 300e18 shares (first deposit 1:1)
PASS: the contract holds 300 USDT
pool 300 USDT: 300 on hand, 0 out in loans
0 Agent ID borrowers, 0 loans, 0 repaid on time (0 USDT), 0 frozen

== holder A asks for credit (CLI)
CanBorrow: you can borrow up to your line
line: 1 USDT, repaid on time 0x
abdullazees31.ai can borrow 1 USDT (line 1 USDT). No fee.
Due in 72 hours (about 2026-11-25T07:32Z). Hold the loan at least a day, repay the full line on time, and your line doubles (1, 2, 4 USDT). Repay late and this Agent ID is frozen for good.
Preview it (shows the parsed tx and risks, nothing is sent):
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0x622dc44f00bd1134d7387ca3e0d0728c93d7c7a8 --value 0 --inputData 0xc5ebeaec0000000000000000000000000000000000000000000000000de0b6b3a7640000 --json
Then, after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json
inputData: 0xc5ebeaec0000000000000000000000000000000000000000000000000de0b6b3a7640000

== holder A sends exactly that calldata (what baw contract-call execute broadcasts)
PASS: holder A received exactly 1 USDT
PASS: status HasLoan
HasLoan: you have an open loan; repay it to raise your line
line: 1 USDT, repaid on time 0x
open loan: 1 USDT due 2026-11-25T07:32Z (71h 59m left)

== second borrow while the first is open
Cannot borrow: HasLoan (you have an open loan; repay it to raise your line)
PASS: CLI refuses (node skill/rung/scripts/rung.mjs borrow 1 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D)
PASS: contract reverts

== holder A repays straight away: the CLI says it would close the loan without climbing
abdullazees31.ai owes 1 USDT, due 2026-11-25T07:32Z (71h 59m left). too early to climb: repaying now closes the loan and your line stays at 1 USDT; hold it until 2026-11-23T07:32Z (a day after the borrow) and it doubles.
Two calls, in order. Preview, confirm and execute step 1 before previewing step 2.
1. approve exactly 1 USDT:
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0x55d398326f99059ff775485246999027b3197955 --value 0 --inputData 0x095ea7b3000000000000000000000000622dc44f00bd1134d7387ca3e0d0728c93d7c7a80000000000000000000000000000000000000000000000000de0b6b3a7640000 --json
2. repay:
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0x622dc44f00bd1134d7387ca3e0d0728c93d7c7a8 --value 0 --inputData 0x402d8883 --json
Each: after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json
PASS: CLI warns an instant repay does not climb

== holder A holds the loan 24 hours, then repays on time: exact approve, then repay (CLI prints both)
abdullazees31.ai owes 1 USDT, due 2026-11-25T07:32Z (71h 59m left). too early to climb: repaying now closes the loan and your line stays at 1 USDT; hold it until 2026-11-23T07:32Z (a day after the borrow) and it doubles.
Two calls, in order. Preview, confirm and execute step 1 before previewing step 2.
1. approve exactly 1 USDT:
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0x55d398326f99059ff775485246999027b3197955 --value 0 --inputData 0x095ea7b3000000000000000000000000622dc44f00bd1134d7387ca3e0d0728c93d7c7a80000000000000000000000000000000000000000000000000de0b6b3a7640000 --json
2. repay:
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0x622dc44f00bd1134d7387ca3e0d0728c93d7c7a8 --value 0 --inputData 0x402d8883 --json
Each: after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json
PASS: step 1 targets the USDT contract
PASS: step 2 targets Rung
PASS: approval is exactly 1 USDT, not unlimited
PASS: holder A is back to 0 USDT: the loan cost nothing
PASS: allowance spent to 0
PASS: line doubled to 2 USDT
PASS: pool NAV still 300 USDT
CanBorrow: you can borrow up to your line
line: 2 USDT, repaid on time 1x

== holder A borrows the full 2 USDT line (the rung that climbs to 4 when repaid on time)
abdullazees31.ai can borrow 2 USDT (line 2 USDT). No fee.
Due in 72 hours (about 2026-11-25T07:32Z). Hold the loan at least a day, repay the full line on time, and your line doubles (1, 2, 4 USDT). Repay late and this Agent ID is frozen for good.
Preview it (shows the parsed tx and risks, nothing is sent):
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0x622dc44f00bd1134d7387ca3e0d0728c93d7c7a8 --value 0 --inputData 0xc5ebeaec0000000000000000000000000000000000000000000000001bc16d674ec80000 --json
Then, after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json
PASS: holder A received exactly 2 USDT

== holder B asks for more than the first line, then borrows 1 USDT
Cannot borrow: amount must be between 0.1 and your line of 1 USDT
PASS: CLI refuses (node skill/rung/scripts/rung.mjs borrow 3 --from 0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24)
Cannot borrow: amount must be between 0.1 and your line of 1 USDT
PASS: CLI refuses (node skill/rung/scripts/rung.mjs borrow 0.05 --from 0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24)
PASS: contract reverts
PASS: holder B received exactly 1 USDT

== wallet without Agent ID
NoAgentId: this address holds no Agent ID; claim one in the Binance App (Wallet > Agent ID)
Cannot borrow: NoAgentId (this address holds no Agent ID; claim one in the Binance App (Wallet > Agent ID))
PASS: CLI refuses (node skill/rung/scripts/rung.mjs borrow 1 --from 0x000000000000000000000000000000000000bEEF)
PASS: contract reverts
PASS: status NoAgentId

== feed and pool (CLI)
2026-11-23T07:32:50.000Z  babalansy03y.ai borrowed 1 USDT
2026-11-23T07:32:48.000Z  abdullazees31.ai borrowed 2 USDT
2026-11-23T07:32:47.000Z  abdullazees31.ai repaid on time 1 USDT
2026-11-22T07:32:45.000Z  abdullazees31.ai borrowed 1 USDT
pool 300 USDT: 297 on hand, 3 out in loans
2 Agent ID borrowers, 3 loans, 1 repaid on time (1 USDT), 0 frozen
PASS: pool NAV 300 USDT with 3 out in loans

== 73 hours pass; holder B does not repay; the overdue loans leave NAV by themselves, then anyone writes B's off
PASS: B is Overdue
PASS: A's open loan is Overdue too
PASS: pool NAV is 297 USDT before any writeOff: the 3 USDT past due left the books within the hour
PASS: stats still show 3 USDT open
PASS: B is Frozen
PASS: pool NAV stays 297 USDT after the writeOff: no double count
PASS: B's dollar left the open stats, A's 2 USDT is still open
Frozen: this Agent ID is frozen after a late loan and cannot borrow again
line: 1 USDT, repaid on time 0x
open loan: 1 USDT due 2026-11-26T07:32Z (95h 59m left)
Cannot borrow: Frozen (this Agent ID is frozen after a late loan and cannot borrow again)
PASS: CLI refuses (node skill/rung/scripts/rung.mjs borrow 1 --from 0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24)
PASS: contract reverts
PASS: contract reverts

== final state (CLI)
2026-11-26T08:32:54.000Z  babalansy03y.ai written off 1 USDT
2026-11-23T07:32:50.000Z  babalansy03y.ai borrowed 1 USDT
2026-11-23T07:32:48.000Z  abdullazees31.ai borrowed 2 USDT
2026-11-23T07:32:47.000Z  abdullazees31.ai repaid on time 1 USDT
2026-11-22T07:32:45.000Z  abdullazees31.ai borrowed 1 USDT
pool 297 USDT: 297 on hand, 2 out in loans
2 Agent ID borrowers, 3 loans, 1 repaid on time (1 USDT), 1 frozen
PASS: 2 Agent ID borrowers
PASS: 1 frozen Agent ID
PASS: 1 loan repaid on time
PASS: 3 loans made
PASS: CLI reads NAV 297 USDT

E2E PASS
```
