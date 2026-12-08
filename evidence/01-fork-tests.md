# Fork tests against the live Agent ID contract

Command: `cd contracts && forge test` (Rung.fork.t.sol plus the review regression suite RungReview.fork.t.sol). Forks BNB Chain mainnet via `https://bsc-mainnet.public.blastapi.io` (head block 138163824 at run time, 2026-12-08). Holders are real Agent ID addresses impersonated on the fork; USDT is the real BSC USDT contract. Reproduce with `node scripts/mutation-proof.mjs`.

## Green

```
Ran 15 tests for test/RungReview.fork.t.sol:RungReviewTest
[PASS] test_H1_fullLineOnTimeRepayStillClimbs() (gas: 973349)
[PASS] test_H1_holdADayThenRepayOnTimeClimbs() (gas: 1369313)
[PASS] test_H1_ladderDoesNotClimbOnDust() (gas: 784844)
[PASS] test_H1_lateDustRepayStillFreezes() (gas: 665823)
[PASS] test_H1_minimumBorrowIsTenthOfAUsdt() (gas: 787584)
[PASS] test_H1_sameBlockClimbOnBorrowedFundsIsDead() (gas: 850954)
[PASS] test_L1L2_orphanNavRounding() (gas: 1552126)
[PASS] test_L1L2_sharePriceSymmetricAfterLoss() (gas: 1267637)
[PASS] test_M1_exitBeforeWriteOff() (gas: 1124310)
[PASS] test_M1_lateRepayOfOverdueLoanNeverWrittenOffKeepsNavExact() (gas: 1043697)
[PASS] test_M1_openLoansInsideTheTermStayInNav() (gas: 1063150)
[PASS] test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff() (gas: 1065484)
[PASS] test_M1_pastDueLoanNeverCountsEvenInItsDueHour() (gas: 803526)
[PASS] test_M2_lockLastsTermFromTheLatestFund() (gas: 776067)
[PASS] test_M2_sandwichLateRepay() (gas: 994991)
Suite result: ok. 15 passed; 0 failed; 0 skipped; finished in 4.44s (8.97s CPU time)
Ran 28 tests for test/Rung.fork.t.sol:RungForkTest
[PASS] test_aFriendCanRepayOnTimeAndTheLineDoubles() (gas: 727511)
[PASS] test_aFriendRepayingLateDoesNotUnfreeze() (gas: 705532)
[PASS] test_backersNeedNoAgentId() (gas: 338718)
[PASS] test_backersShareDefaultsAtNav() (gas: 1522427)
[PASS] test_borrowAmountBounds() (gas: 510270)
[PASS] test_borrowThenJoinCountsTheHandleOnce() (gas: 893029)
[PASS] test_distinctHandlesCountsEachHandle() (gas: 802242)
[PASS] test_emptyPoolRefusesBorrowing() (gas: 702301)
[PASS] test_feedListsLatestFirst() (gas: 885797)
[PASS] test_frozenHandleCannotBorrow() (gas: 664908)
[PASS] test_frozenHandleCannotJoin() (gas: 694867)
[PASS] test_holderBorrowsFirstLine() (gas: 699736)
[PASS] test_inflationAttackFails() (gas: 751360)
[PASS] test_joinNeedsNoPoolCash() (gas: 140086)
[PASS] test_joinRecordsTheHandleForGasOnly() (gas: 565402)
[PASS] test_joinThenBorrowCountsTheHandleOnce() (gas: 708284)
[PASS] test_joinTwiceReverts() (gas: 149563)
[PASS] test_joinWithoutAgentIdReverts() (gas: 24518)
[PASS] test_lateRepayClearsTheDebtButFreezesTheHandle() (gas: 875052)
[PASS] test_onTimeRepayDoublesLineToTheCap() (gas: 1177698)
[PASS] test_realHoldersGetFirstLineAndOthersGetNone() (gas: 29085)
[PASS] test_rejectsFeeOnTransferToken() (gas: 2619180)
[PASS] test_repayExactlyAtDueTimeIsOnTime() (gas: 693882)
[PASS] test_secondLoanWhileOneIsOpenReverts() (gas: 641978)
[PASS] test_walletWithoutAgentIdIsRefused() (gas: 378323)
[PASS] test_withdrawRevertsWhileCashIsOut() (gas: 1350502)
[PASS] test_writeOffAfterDueFreezesAndKeepsNavHonest() (gas: 962814)
[PASS] test_writtenOffDebtRepaidLaterReturnsToThePool() (gas: 972804)
Suite result: ok. 28 passed; 0 failed; 0 skipped; finished in 4.66s (7.05s CPU time)
Ran 2 test suites in 4.66s (9.10s CPU time): 43 tests passed, 0 failed, 0 skipped (43 total tests)
```

## The tests can fail

Each guard was removed in turn and the suite run. The original source was then restored and re-ran green (above).

| Mutant | Suite | Tests that turned red |
|---|---|---|
| Agent ID gate removed from statusOf | 42 tests passed, 1 failed | test_walletWithoutAgentIdIsRefused |
| frozen check removed from statusOf | 38 tests passed, 5 failed | test_aFriendRepayingLateDoesNotUnfreeze, test_frozenHandleCannotBorrow, test_lateRepayClearsTheDebtButFreezesTheHandle, test_writeOffAfterDueFreezesAndKeepsNavHonest, test_writtenOffDebtRepaidLaterReturnsToThePool |
| on-time check removed from repay | 38 tests passed, 5 failed | test_aFriendRepayingLateDoesNotUnfreeze, test_frozenHandleCannotBorrow, test_lateRepayClearsTheDebtButFreezesTheHandle, test_H1_holdADayThenRepayOnTimeClimbs, test_H1_lateDustRepayStillFreezes |
| line cap removed | 42 tests passed, 1 failed | test_onTimeRepayDoublesLineToTheCap |
| writeOff allowed before the due time | 42 tests passed, 1 failed | test_writeOffAfterDueFreezesAndKeepsNavHonest |
| pool value read from raw token balance (donation inflation) | 42 tests passed, 1 failed | test_inflationAttackFails |
| line climbs on any on-time repay, not only a repaid full line (dust climb) | 42 tests passed, 1 failed | test_H1_fullLineOnTimeRepayStillClimbs |
| MIN_HOLD check removed: a repay in the borrow block climbs (same-block climb on borrowed funds) | 41 tests passed, 2 failed | test_H1_holdADayThenRepayOnTimeClimbs, test_H1_sameBlockClimbOnBorrowedFundsIsDead |
| NAV counts every open loan, past-due buckets never leave (stale NAV) | 39 tests passed, 4 failed | test_M1_exitBeforeWriteOff, test_M1_lateRepayOfOverdueLoanNeverWrittenOffKeepsNavExact, test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff, test_M1_pastDueLoanNeverCountsEvenInItsDueHour |
| NAV counts the current hour's bucket again (a loan past dueAt stays in NAV for up to an hour) | 42 tests passed, 1 failed | test_M1_pastDueLoanNeverCountsEvenInItsDueHour |
| repay leaves the loan in its due bucket (NAV double count) | 40 tests passed, 3 failed | test_H1_sameBlockClimbOnBorrowedFundsIsDead, test_onTimeRepayDoublesLineToTheCap |
| minimum borrow removed | 42 tests passed, 1 failed | test_H1_minimumBorrowIsTenthOfAUsdt |
| backer withdraw lock removed (JIT sandwich) | 41 tests passed, 2 failed | test_M2_lockLastsTermFromTheLatestFund, test_M2_sandwichLateRepay |
| zero-value withdraw allowed (orphan NAV) | 42 tests passed, 1 failed | test_L1L2_orphanNavRounding |
| join: Agent ID gate removed | 42 tests passed, 1 failed | test_joinWithoutAgentIdReverts |
| join: frozen handle allowed to join | 42 tests passed, 1 failed | test_frozenHandleCannotJoin |
| join: second join allowed | 42 tests passed, 1 failed | test_joinTwiceReverts |
| join: a handle that already borrowed is counted again | 42 tests passed, 1 failed | test_borrowThenJoinCountsTheHandleOnce |
| borrow: a handle that joined is counted again | 42 tests passed, 1 failed | test_joinThenBorrowCountsTheHandleOnce |
| borrow: a first borrow without a join is not counted | 40 tests passed, 3 failed | test_borrowThenJoinCountsTheHandleOnce, test_distinctHandlesCountsEachHandle, test_frozenHandleCannotJoin |
