# End-to-end on a BNB Chain mainnet fork

Command: `./scripts/e2e-fork.sh` (exit 0). anvil forks `https://bsc-mainnet.public.blastapi.io` at head block 138163480 on 2026-12-08. Holders A, B and C are real Agent ID addresses impersonated on the fork and send the exact calldata `skill/rung/scripts/rung.mjs` prints for `baw contract-call`; the pool is funded with 300 USDT of the real BSC USDT; the wallet without an Agent ID is a fresh address. The run covers the free join (before the pool holds a cent, once per handle, refused without an Agent ID and for a frozen handle, one count per handle whether it joined or borrowed first), the agent brief's calldata, borrow, repay and the line doubling, a write-off, the backer lock and the pilot report. Every line starting PASS is a checked post-condition; any miss exits non-zero.

```
fork head: 138163480 (forked from BNB Chain mainnet via https://bsc-mainnet.public.blastapi.io)

== deploy Rung
Rung: 0xa201632F83C2f4e0Df1f106219b8b544Ec76cf59
PASS: points at live Agent ID 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F
PASS: lends real BSC USDT 0x55d398326f99059fF775485246999027B3197955

== launch preflight on the fresh deployment (read only)
preflight: deployments/31337.json, Rung 0xa201632F83C2f4e0Df1f106219b8b544Ec76cf59 via http://127.0.0.1:8560
PASS: RPC chain id matches the config (31337)
PASS: contract code exists at 0xa201632F83C2f4e0Df1f106219b8b544Ec76cf59
PASS: MAX_LINE is 4 USDT (4000000000000000000)
PASS: first line is 1 USDT (1000000000000000000)
PASS: minimum loan is 0.1 USDT (100000000000000000)
PASS: backer lock and loan term are 72 h (259200 s) (259200)
PASS: MIN_HOLD is 24 h (86400 s) (86400)
PASS: distinctHandles() reads 0
PASS: join() exists and refuses a wallet without an Agent ID
PASS: Rung's registry is the config's Agent ID (0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F)
PASS: Rung lends the config's USDT (0x55d398326f99059fF775485246999027B3197955)
PASS: the registry's live signer is the pinned signer (0x457C1fd14750c6c30886A2f2B57F1eF44B095882)
PASS: the registry has code at 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F
PASS: the registry Rung points at has code
PASS: config registry equals EXPECT_REGISTRY (0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F)
PASS: Rung's registry equals EXPECT_REGISTRY (0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F)
info: EXPECT_SIGNER not set, the signer is only checked against the config pin
info: EXPECT_OWNER not set, the owner is not checked
info: registry owner 0x457C1fd14750c6c30886A2f2B57F1eF44B095882, pending owner 0x082b3370974E3DA99c6e3572A7FcBd2222f9a350 (owner can mint handles and rotate the signer)
exposure: one Agent ID can hold 4 USDT of loans at the top rung
exposure: 5 Agent IDs at the top rung need a 20 USDT pool
exposure: 10 Agent IDs at the top rung need a 40 USDT pool
exposure: 50 Agent IDs at the top rung need a 200 USDT pool
exposure: pool now 0 USDT covers 0 Agent IDs at the top rung; the 20 USDT pilot covers 5
PREFLIGHT PASS
PASS: preflight fails on a wrong EXPECT_SIGNER

== holders A and C join for gas only, before the pool holds a cent, with the CLI's calldata
PASS: nobody on Rung yet
musa3349.ai can join Rung. Gas only: no funds move, no debt, your line stays as it is. 0 Agent IDs on Rung so far.
Preview it (shows the parsed tx and risks, nothing is sent):
  baw contract-call preview --binanceChainId 56 --from 0x23eb54721e7434181dD69f312Dd1C74bb5Fe4A45 --to 0xa201632f83c2f4e0df1f106219b8b544ec76cf59 --value 0 --inputData 0xb688a363 --json
Then, after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json
PASS: C counted
PASS: C is recorded as joined
PASS: joining moved no USDT
PASS: joining left the line at 1 USDT
PASS: A counted
PASS: a join is not a borrow
Cannot join: this Agent ID has already joined Rung
PASS: CLI refuses (node skill/rung/scripts/rung.mjs join --from 0x23eb54721e7434181dD69f312Dd1C74bb5Fe4A45)
PASS: contract reverts
PASS: contract reverts AlreadyJoined()
PASS: a second join counts nothing
Cannot join: NoAgentId (this address holds no Agent ID; claim one in the Binance App (Wallet > Agent ID))
PASS: CLI refuses (node skill/rung/scripts/rung.mjs join --from 0x000000000000000000000000000000000000bEEF)
PASS: contract reverts NoAgentId()

== the agent brief generated from the deployment carries the same calldata the CLI builds
PASS: brief has join

== backer funds the pool with 300 USDT (exact approval)
PASS: pool NAV is 300 USDT
PASS: backer holds 300e18 shares (first deposit 1:1)
PASS: the contract holds 300 USDT
pool 300 USDT: 300 on hand, 0 out in loans
2 Agent IDs on Rung, 0 Agent ID borrowers, 0 loans, 0 repaid on time (0 USDT), 0 frozen

== holder A asks for credit (CLI)
CanBorrow: you can borrow up to your line
line: 1 USDT, repaid on time 0x
abdullazees31.ai can borrow 1 USDT (line 1 USDT). No fee.
Due in 72 hours (about 2026-12-11T14:34Z). Hold the loan at least a day, repay the full line on time, and your line doubles (1, 2, 4 USDT). Repay late and this Agent ID is frozen for good.
Preview it (shows the parsed tx and risks, nothing is sent):
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0xa201632f83c2f4e0df1f106219b8b544ec76cf59 --value 0 --inputData 0xc5ebeaec0000000000000000000000000000000000000000000000000de0b6b3a7640000 --json
Then, after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json
inputData: 0xc5ebeaec0000000000000000000000000000000000000000000000000de0b6b3a7640000
PASS: brief has borrow 1 USDT

== holder A sends exactly that calldata (what baw contract-call execute broadcasts)
PASS: holder A received exactly 1 USDT
PASS: status HasLoan
PASS: A joined, then borrowed: still counted once
HasLoan: you have an open loan; repay it to raise your line
line: 1 USDT, repaid on time 0x
open loan: 1 USDT due 2026-12-11T14:34Z (72h 0m left)

== second borrow while the first is open
Cannot borrow: HasLoan (you have an open loan; repay it to raise your line)
PASS: CLI refuses (node skill/rung/scripts/rung.mjs borrow 1 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D)
PASS: contract reverts

== holder A repays straight away: the CLI says it would close the loan without climbing
abdullazees31.ai owes 1 USDT, due 2026-12-11T14:34Z (72h 0m left). too early to climb: repaying now closes the loan and your line stays at 1 USDT; hold it until 2026-12-09T14:34Z (a day after the borrow) and it doubles.
Two calls, in order. Preview, confirm and execute step 1 before previewing step 2.
1. approve exactly 1 USDT:
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0x55d398326f99059ff775485246999027b3197955 --value 0 --inputData 0x095ea7b3000000000000000000000000a201632f83c2f4e0df1f106219b8b544ec76cf590000000000000000000000000000000000000000000000000de0b6b3a7640000 --json
2. repay:
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0xa201632f83c2f4e0df1f106219b8b544ec76cf59 --value 0 --inputData 0x402d8883 --json
Each: after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json
PASS: CLI warns an instant repay does not climb

== holder A holds the loan 24 hours, then repays on time: exact approve, then repay (CLI prints both)
abdullazees31.ai owes 1 USDT, due 2026-12-11T14:34Z (47h 59m left). on time: your line doubles to 2 USDT.
Two calls, in order. Preview, confirm and execute step 1 before previewing step 2.
1. approve exactly 1 USDT:
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0x55d398326f99059ff775485246999027b3197955 --value 0 --inputData 0x095ea7b3000000000000000000000000a201632f83c2f4e0df1f106219b8b544ec76cf590000000000000000000000000000000000000000000000000de0b6b3a7640000 --json
2. repay:
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0xa201632f83c2f4e0df1f106219b8b544ec76cf59 --value 0 --inputData 0x402d8883 --json
Each: after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json
PASS: brief has the exact 1 USDT approval
PASS: brief has repay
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
Due in 72 hours (about 2026-12-12T14:34Z). Hold the loan at least a day, repay the full line on time, and your line doubles (1, 2, 4 USDT). Repay late and this Agent ID is frozen for good.
Preview it (shows the parsed tx and risks, nothing is sent):
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0xa201632f83c2f4e0df1f106219b8b544ec76cf59 --value 0 --inputData 0xc5ebeaec0000000000000000000000000000000000000000000000001bc16d674ec80000 --json
Then, after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json
PASS: holder A received exactly 2 USDT

== holder B asks for more than the first line, then borrows 1 USDT
Cannot borrow: amount must be between 0.1 and your line of 1 USDT
PASS: CLI refuses (node skill/rung/scripts/rung.mjs borrow 3 --from 0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24)
Cannot borrow: amount must be between 0.1 and your line of 1 USDT
PASS: CLI refuses (node skill/rung/scripts/rung.mjs borrow 0.05 --from 0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24)
PASS: contract reverts
PASS: holder B received exactly 1 USDT
PASS: B's first borrow counted without a join

== holder B joins after borrowing: recorded, not counted twice
PASS: B is recorded as joined
PASS: still 3 handles on Rung

== wallet without Agent ID
NoAgentId: this address holds no Agent ID; claim one in the Binance App (Wallet > Agent ID)
Cannot borrow: NoAgentId (this address holds no Agent ID; claim one in the Binance App (Wallet > Agent ID))
PASS: CLI refuses (node skill/rung/scripts/rung.mjs borrow 1 --from 0x000000000000000000000000000000000000bEEF)
PASS: contract reverts
PASS: status NoAgentId

== feed and pool (CLI)
2026-12-09T14:34:21.000Z  babalansy03y.ai joined
2026-12-09T14:34:20.000Z  babalansy03y.ai borrowed 1 USDT
2026-12-09T14:34:18.000Z  abdullazees31.ai borrowed 2 USDT
2026-12-09T14:34:17.000Z  abdullazees31.ai repaid on time 1 USDT
2026-12-08T14:34:13.000Z  abdullazees31.ai borrowed 1 USDT
2026-12-08T14:34:07.000Z  abdullazees31.ai joined
2026-12-08T14:34:06.000Z  musa3349.ai joined
pool 300 USDT: 297 on hand, 3 out in loans
3 Agent IDs on Rung, 2 Agent ID borrowers, 3 loans, 1 repaid on time (1 USDT), 0 frozen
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
open loan: 1 USDT due 2026-12-12T14:34Z (past due)
Cannot borrow: Frozen (this Agent ID is frozen after a late loan and cannot borrow again)
PASS: CLI refuses (node skill/rung/scripts/rung.mjs borrow 1 --from 0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24)
PASS: contract reverts
PASS: contract reverts
Cannot join: Frozen (this Agent ID is frozen after a late loan and cannot borrow again)
PASS: CLI refuses (node skill/rung/scripts/rung.mjs join --from 0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24)
PASS: contract reverts HandleFrozen()
PASS: a frozen handle adds nothing

== final state (CLI)
2026-12-12T15:34:24.000Z  babalansy03y.ai written off 1 USDT
2026-12-09T14:34:21.000Z  babalansy03y.ai joined
2026-12-09T14:34:20.000Z  babalansy03y.ai borrowed 1 USDT
2026-12-09T14:34:18.000Z  abdullazees31.ai borrowed 2 USDT
2026-12-09T14:34:17.000Z  abdullazees31.ai repaid on time 1 USDT
2026-12-08T14:34:13.000Z  abdullazees31.ai borrowed 1 USDT
2026-12-08T14:34:07.000Z  abdullazees31.ai joined
2026-12-08T14:34:06.000Z  musa3349.ai joined
pool 297 USDT: 297 on hand, 2 out in loans
3 Agent IDs on Rung, 2 Agent ID borrowers, 3 loans, 1 repaid on time (1 USDT), 1 frozen
PASS: 2 Agent ID borrowers
PASS: 3 Agent IDs on Rung
PASS: feed shows 3 joins
PASS: 1 frozen Agent ID
PASS: 1 loan repaid on time
PASS: 3 loans made
PASS: CLI reads NAV 297 USDT

== backer lock: a second backer funds 10 USDT, the 72 hour lock holds, a second fund restarts it, then the exit pays out
PASS: lock runs 72 hours from the fund
PASS: withdraw at 0h reverts with Locked
PASS: withdraw at 71h reverts with Locked
PASS: contract reverts
PASS: the second fund restarts the lock from now
PASS: 73h after the first fund, 2h after the second: still Locked
PASS: backer exits all shares and receives exactly their pro-rata value (14999999999999999999 wei)
PASS: backer holds no shares after the exit
PASS: payout is at most the 15 USDT funded and within 1 USDT of it: shares were bought at the post-loss price

== pilot report (CLI, read only): the numbers the pilot's kill-shot decision reads
pilot report: Rung 0xa201632f83c2f4e0df1f106219b8b544ec76cf59 at block 138163504
loans issued: 3 (4 USDT borrowed, 2 USDT still open)
on-time repay rate: 33.3% (1 of 3) against the 30% bar: bar met (30%)
written off: 1 (1 USDT)
NAV: 297.000000000000000001 USDT
Agent ID owner key 0x457c1fd14750c6c30886a2f2b57f1ef44b095882 (signer 0x457c1fd14750c6c30886a2f2b57f1ef44b095882, pending owner 0x082b3370974e3da99c6e3572a7fcbd2222f9a350); since block 138163481: 0 owner-minted handles (adminRegister), 0 signer changes
PASS: report: 3 loans issued (A 1, A 2, B 1)
PASS: report: 4 USDT borrowed in total
PASS: report: 1 loan repaid on time
PASS: report: on-time repay rate 33.3 percent (1 of 3)
PASS: report: clears the 30 percent pilot bar
PASS: report: 1 written off (holder B)
PASS: report: 1 USDT written off
PASS: report: NAV 297 USDT
PASS: report: no owner-minted handle yet
PASS: report: no signer rotation yet
PASS: report reads the live Agent ID owner key
PASS: report reads the live Agent ID signer key

== the fresh-handle risk (M3): the owner key cannot re-handle a defaulter's wallet, but can hand a new wallet a clean line, and the report sees it
PASS: contract reverts
PASS: the new wallet has no line before it has a handle
PASS: the owner-minted handle starts at a clean 1 USDT line
pilot report: Rung 0xa201632f83c2f4e0df1f106219b8b544ec76cf59 at block 138163505
loans issued: 3 (4 USDT borrowed, 2 USDT still open)
on-time repay rate: 33.3% (1 of 3) against the 30% bar: bar met (30%)
written off: 1 (1 USDT)
NAV: 297.000000000000000001 USDT
Agent ID owner key 0x457c1fd14750c6c30886a2f2b57f1ef44b095882 (signer 0x457c1fd14750c6c30886a2f2b57f1ef44b095882, pending owner 0x082b3370974e3da99c6e3572a7fcbd2222f9a350); since block 138163481: 1 owner-minted handles (adminRegister), 0 signer changes
  block 138163505 pilotfresh1.ai -> 0x000000000000000000000000000000000000f2e5 (Rung status CanBorrow)
PASS: report: 1 owner-minted handle
PASS: report names the handle
PASS: report names the wallet
PASS: report shows the minted wallet can borrow
PASS: report: still no signer rotation
PASS: preflight fails once the registry signer is rotated away from the pinned one
PASS: report counts a signer rotation

E2E PASS
```
