# Fork tests against the live Agent ID contract

Command: `cd contracts && forge test` (Rung.fork.t.sol plus the review regression suite RungReview.fork.t.sol). Forks BNB Chain mainnet via `https://bsc-mainnet.public.blastapi.io` (head block 135039289 at run time, 2026-11-22). Holders are real Agent ID addresses impersonated on the fork; USDT is the real BSC USDT contract. Reproduce with `node scripts/mutation-proof.mjs`.

## Green

```
Ran 15 tests for test/RungReview.fork.t.sol:RungReviewTest
[PASS] test_H1_fullLineOnTimeRepayStillClimbs() (gas: 948674)
[PASS] test_H1_holdADayThenRepayOnTimeClimbs() (gas: 1347548)
[PASS] test_H1_ladderDoesNotClimbOnDust() (gas: 760347)
[PASS] test_H1_lateDustRepayStillFreezes() (gas: 641393)
[PASS] test_H1_minimumBorrowIsTenthOfAUsdt() (gas: 714338)
[PASS] test_H1_sameBlockClimbOnBorrowedFundsIsDead() (gas: 826480)
[PASS] test_L1L2_orphanNavRounding() (gas: 1527785)
[PASS] test_L1L2_sharePriceSymmetricAfterLoss() (gas: 1243362)
[PASS] test_M1_exitBeforeWriteOff() (gas: 1097350)
[PASS] test_M1_lateRepayOfOverdueLoanNeverWrittenOffKeepsNavExact() (gas: 1016893)
[PASS] test_M1_openLoansInsideTheTermStayInNav() (gas: 1039055)
[PASS] test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff() (gas: 1041322)
[PASS] test_M1_pastDueLoanNeverCountsEvenInItsDueHour() (gas: 779185)
[PASS] test_M2_lockLastsTermFromTheLatestFund() (gas: 776001)
[PASS] test_M2_sandwichLateRepay() (gas: 970517)
Suite result: ok. 15 passed; 0 failed; 0 skipped; finished in 5.79s (9.51s CPU time)
Ran 20 tests for test/Rung.fork.t.sol:RungForkTest
[PASS] test_aFriendCanRepayOnTimeAndTheLineDoubles() (gas: 702970)
[PASS] test_aFriendRepayingLateDoesNotUnfreeze() (gas: 681080)
[PASS] test_backersNeedNoAgentId() (gas: 338696)
[PASS] test_backersShareDefaultsAtNav() (gas: 1495645)
[PASS] test_borrowAmountBounds() (gas: 461454)
[PASS] test_emptyPoolRefusesBorrowing() (gas: 653485)
[PASS] test_feedListsLatestFirst() (gas: 858859)
[PASS] test_frozenHandleCannotBorrow() (gas: 640411)
[PASS] test_holderBorrowsFirstLine() (gas: 675439)
[PASS] test_inflationAttackFails() (gas: 751515)
[PASS] test_lateRepayClearsTheDebtButFreezesTheHandle() (gas: 850733)
[PASS] test_onTimeRepayDoublesLineToTheCap() (gas: 1153025)
[PASS] test_realHoldersGetFirstLineAndOthersGetNone() (gas: 28822)
[PASS] test_rejectsFeeOnTransferToken() (gas: 2430376)
[PASS] test_repayExactlyAtDueTimeIsOnTime() (gas: 669363)
[PASS] test_secondLoanWhileOneIsOpenReverts() (gas: 617504)
[PASS] test_walletWithoutAgentIdIsRefused() (gas: 378212)
[PASS] test_withdrawRevertsWhileCashIsOut() (gas: 1320967)
[PASS] test_writeOffAfterDueFreezesAndKeepsNavHonest() (gas: 938385)
[PASS] test_writtenOffDebtRepaidLaterReturnsToThePool() (gas: 948508)
Suite result: ok. 20 passed; 0 failed; 0 skipped; finished in 5.79s (11.77s CPU time)
Ran 2 test suites in 5.79s (11.58s CPU time): 35 tests passed, 0 failed, 0 skipped (35 total tests)
```

## The tests can fail

Each guard was removed in turn and the suite run. The original source was then restored and re-ran green (above).

| Mutant | Suite | Tests that turned red |
|---|---|---|
| Agent ID gate removed from statusOf | 34 tests passed, 1 failed | test_walletWithoutAgentIdIsRefused |
| frozen check removed from statusOf | 30 tests passed, 5 failed | test_aFriendRepayingLateDoesNotUnfreeze, test_frozenHandleCannotBorrow, test_lateRepayClearsTheDebtButFreezesTheHandle, test_writeOffAfterDueFreezesAndKeepsNavHonest, test_writtenOffDebtRepaidLaterReturnsToThePool |
| on-time check removed from repay | 30 tests passed, 5 failed | test_aFriendRepayingLateDoesNotUnfreeze, test_frozenHandleCannotBorrow, test_lateRepayClearsTheDebtButFreezesTheHandle, test_H1_holdADayThenRepayOnTimeClimbs, test_H1_lateDustRepayStillFreezes |
| line cap removed | 34 tests passed, 1 failed | test_onTimeRepayDoublesLineToTheCap |
| writeOff allowed before the due time | 34 tests passed, 1 failed | test_writeOffAfterDueFreezesAndKeepsNavHonest |
| pool value read from raw token balance (donation inflation) | 34 tests passed, 1 failed | test_inflationAttackFails |
| line climbs on any on-time repay, not only a repaid full line (dust climb) | 34 tests passed, 1 failed | test_H1_fullLineOnTimeRepayStillClimbs |
| MIN_HOLD check removed: a repay in the borrow block climbs (same-block climb on borrowed funds) | 33 tests passed, 2 failed | test_H1_holdADayThenRepayOnTimeClimbs, test_H1_sameBlockClimbOnBorrowedFundsIsDead |
| NAV counts every open loan, past-due buckets never leave (stale NAV) | 31 tests passed, 4 failed | test_M1_exitBeforeWriteOff, test_M1_lateRepayOfOverdueLoanNeverWrittenOffKeepsNavExact, test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff, test_M1_pastDueLoanNeverCountsEvenInItsDueHour |
| NAV counts the current hour's bucket again (a loan past dueAt stays in NAV for up to an hour) | 34 tests passed, 1 failed | test_M1_pastDueLoanNeverCountsEvenInItsDueHour |
| repay leaves the loan in its due bucket (NAV double count) | 32 tests passed, 3 failed | test_H1_sameBlockClimbOnBorrowedFundsIsDead, test_onTimeRepayDoublesLineToTheCap |
| minimum borrow removed | 34 tests passed, 1 failed | test_H1_minimumBorrowIsTenthOfAUsdt |
| backer withdraw lock removed (JIT sandwich) | 33 tests passed, 2 failed | test_M2_lockLastsTermFromTheLatestFund, test_M2_sandwichLateRepay |
| zero-value withdraw allowed (orphan NAV) | 34 tests passed, 1 failed | test_L1L2_orphanNavRounding |
