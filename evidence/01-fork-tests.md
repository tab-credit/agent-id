# Fork tests against the live Agent ID contract

Command: `cd contracts && forge test` (Rung.fork.t.sol plus the review regression suite RungReview.fork.t.sol). Forks BNB Chain mainnet via `https://bsc-mainnet.public.blastapi.io` (head block 135038419 at run time, 2026-11-22). Holders are real Agent ID addresses impersonated on the fork; USDT is the real BSC USDT contract. Reproduce with `node scripts/mutation-proof.mjs`.

## Green

```
Ran 20 tests for test/Rung.fork.t.sol:RungForkTest
[PASS] test_aFriendCanRepayOnTimeAndTheLineDoubles() (gas: 704650)
[PASS] test_aFriendRepayingLateDoesNotUnfreeze() (gas: 683514)
[PASS] test_backersNeedNoAgentId() (gas: 341240)
[PASS] test_backersShareDefaultsAtNav() (gas: 1502631)
[PASS] test_borrowAmountBounds() (gas: 463954)
[PASS] test_emptyPoolRefusesBorrowing() (gas: 655897)
[PASS] test_feedListsLatestFirst() (gas: 906491)
[PASS] test_frozenHandleCannotBorrow() (gas: 642889)
[PASS] test_holderBorrowsFirstLine() (gas: 678417)
[PASS] test_inflationAttackFails() (gas: 756779)
[PASS] test_lateRepayClearsTheDebtButFreezesTheHandle() (gas: 853623)
[PASS] test_onTimeRepayDoublesLineToTheCap() (gas: 1064841)
[PASS] test_realHoldersGetFirstLineAndOthersGetNone() (gas: 29042)
[PASS] test_rejectsFeeOnTransferToken() (gas: 2409662)
[PASS] test_repayExactlyAtDueTimeIsOnTime() (gas: 671498)
[PASS] test_secondLoanWhileOneIsOpenReverts() (gas: 619982)
[PASS] test_walletWithoutAgentIdIsRefused() (gas: 380668)
[PASS] test_withdrawRevertsWhileCashIsOut() (gas: 1325687)
[PASS] test_writeOffAfterDueFreezesAndKeepsNavHonest() (gas: 942175)
[PASS] test_writtenOffDebtRepaidLaterReturnsToThePool() (gas: 952075)
Suite result: ok. 20 passed; 0 failed; 0 skipped; finished in 5.31s (11.70s CPU time)
Ran 12 tests for test/RungReview.fork.t.sol:RungReviewTest
[PASS] test_H1_fullLineOnTimeRepayStillClimbs() (gas: 944701)
[PASS] test_H1_ladderDoesNotClimbOnDust() (gas: 762558)
[PASS] test_H1_lateDustRepayStillFreezes() (gas: 643641)
[PASS] test_H1_minimumBorrowIsTenthOfAUsdt() (gas: 716746)
[PASS] test_L1L2_orphanNavRounding() (gas: 1533251)
[PASS] test_L1L2_sharePriceSymmetricAfterLoss() (gas: 1251189)
[PASS] test_M1_exitBeforeWriteOff() (gas: 1102576)
[PASS] test_M1_lateRepayOfOverdueLoanNeverWrittenOffKeepsNavExact() (gas: 1022300)
[PASS] test_M1_openLoansInsideTheTermStayInNav() (gas: 1043898)
[PASS] test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff() (gas: 1045713)
[PASS] test_M2_lockLastsTermFromTheLatestFund() (gas: 779984)
[PASS] test_M2_sandwichLateRepay() (gas: 973435)
Suite result: ok. 12 passed; 0 failed; 0 skipped; finished in 5.98s (7.61s CPU time)
Ran 2 test suites in 5.98s (11.29s CPU time): 32 tests passed, 0 failed, 0 skipped (32 total tests)
```

## The tests can fail

Each guard was removed in turn and the suite run. The original source was then restored and re-ran green (above).

| Mutant | Suite | Tests that turned red |
|---|---|---|
| Agent ID gate removed from statusOf | 31 tests passed, 1 failed | test_walletWithoutAgentIdIsRefused |
| frozen check removed from statusOf | 27 tests passed, 5 failed | test_aFriendRepayingLateDoesNotUnfreeze, test_frozenHandleCannotBorrow, test_lateRepayClearsTheDebtButFreezesTheHandle, test_writeOffAfterDueFreezesAndKeepsNavHonest, test_writtenOffDebtRepaidLaterReturnsToThePool |
| on-time check removed from repay | 28 tests passed, 4 failed | test_aFriendRepayingLateDoesNotUnfreeze, test_frozenHandleCannotBorrow, test_lateRepayClearsTheDebtButFreezesTheHandle, test_H1_lateDustRepayStillFreezes |
| line cap removed | 31 tests passed, 1 failed | test_onTimeRepayDoublesLineToTheCap |
| writeOff allowed before the due time | 31 tests passed, 1 failed | test_writeOffAfterDueFreezesAndKeepsNavHonest |
| pool value read from raw token balance (donation inflation) | 31 tests passed, 1 failed | test_inflationAttackFails |
| line climbs on any on-time repay, not only a repaid full line (dust climb) | 30 tests passed, 2 failed | test_H1_fullLineOnTimeRepayStillClimbs, test_H1_ladderDoesNotClimbOnDust |
| NAV counts every open loan, past-due buckets never leave (stale NAV) | 29 tests passed, 3 failed | test_M1_exitBeforeWriteOff, test_M1_lateRepayOfOverdueLoanNeverWrittenOffKeepsNavExact, test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff |
| repay leaves the loan in its due bucket (NAV double count) | 29 tests passed, 3 failed | test_lateRepayClearsTheDebtButFreezesTheHandle, test_onTimeRepayDoublesLineToTheCap |
| minimum borrow removed | 31 tests passed, 1 failed | test_H1_minimumBorrowIsTenthOfAUsdt |
| backer withdraw lock removed (JIT sandwich) | 30 tests passed, 2 failed | test_M2_lockLastsTermFromTheLatestFund, test_M2_sandwichLateRepay |
| zero-value withdraw allowed (orphan NAV) | 31 tests passed, 1 failed | test_L1L2_orphanNavRounding |
