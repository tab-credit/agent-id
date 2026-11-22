# Security review regression suite: red before, green after

Source of the exploits: `research/rung-review-poc.t.sol`. Each is ported into `contracts/test/RungReview.fork.t.sol` asserting the safe behaviour, plus tests for the new rules. Same suite, two contracts, BNB Chain mainnet fork.

| Finding | Fix in Rung.sol | Red tests on the pre-fix contract |
|---|---|---|
| H1 dust climb | the line doubles only when the repaid principal equals the full line; only full-line repayments count in `onTimeRepays` and the pool's on-time stats; minimum loan 0.1 USDT | test_H1_ladderDoesNotClimbOnDust, test_H1_fullLineOnTimeRepayStillClimbs, test_H1_minimumBorrowIsTenthOfAUsdt |
| M1 overdue loans in NAV | open principal bucketed by due hour; `nav()` sums cash plus buckets from the current hour over the 73 hour window | test_M1_exitBeforeWriteOff, test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff, test_M1_lateRepayOfOverdueLoanNeverWrittenOffKeepsNavExact |
| M2 sandwich | `withdraw` reverts `Locked` until 72 hours after that backer's latest `fund` | test_M2_sandwichLateRepay, test_M2_lockLastsTermFromTheLatestFund |
| L1/L2 share math | same virtual-offset formula for `fund`, `withdraw` and `valueOf`; `withdraw` reverts when the value is 0 | test_L1L2_orphanNavRounding |

## Before (pre-fix contract, git HEAD cb38173)

```
[FAIL: 1 of a 2 USDT line is not a full-line repayment: 4000000000000000000 != 2000000000000000000] test_H1_fullLineOnTimeRepayStillClimbs() (gas: 711304)
[FAIL: dust repayments keep the line: 4000000000000000000 != 1000000000000000000] test_H1_ladderDoesNotClimbOnDust() (gas: 700838)
[PASS] test_H1_lateDustRepayStillFreezes() (gas: 432675)
[FAIL: next call did not revert as expected] test_H1_minimumBorrowIsTenthOfAUsdt() (gas: 379609)
[FAIL: next call did not revert as expected] test_L1L2_orphanNavRounding() (gas: 492458)
[PASS] test_L1L2_sharePriceSymmetricAfterLoss() (gas: 478683)
[FAIL: exit after due should not get par on overdue loans: 4000000000000000000 > 3000000000000000000] test_M1_exitBeforeWriteOff() (gas: 793943)
[FAIL: assertion failed: 300000000000000000000 != 298000000000000000000] test_M1_lateRepayOfOverdueLoanNeverWrittenOffKeepsNavExact() (gas: 499801)
[PASS] test_M1_openLoansInsideTheTermStayInNav() (gas: 455838)
[FAIL: one hour past due the loan is out of NAV, nobody called writeOff: 300000000000000000000 != 299000000000000000000] test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff() (gas: 388065)
[FAIL: next call did not revert as expected] test_M2_lockLastsTermFromTheLatestFund() (gas: 163470)
[FAIL: next call did not revert as expected] test_M2_sandwichLateRepay() (gas: 655984)
[FAIL: 1 of a 2 USDT line is not a full-line repayment: 4000000000000000000 != 2000000000000000000] test_H1_fullLineOnTimeRepayStillClimbs() (gas: 711304)
[FAIL: dust repayments keep the line: 4000000000000000000 != 1000000000000000000] test_H1_ladderDoesNotClimbOnDust() (gas: 700838)
[FAIL: next call did not revert as expected] test_H1_minimumBorrowIsTenthOfAUsdt() (gas: 379609)
[FAIL: next call did not revert as expected] test_L1L2_orphanNavRounding() (gas: 492458)
[FAIL: exit after due should not get par on overdue loans: 4000000000000000000 > 3000000000000000000] test_M1_exitBeforeWriteOff() (gas: 793943)
[FAIL: assertion failed: 300000000000000000000 != 298000000000000000000] test_M1_lateRepayOfOverdueLoanNeverWrittenOffKeepsNavExact() (gas: 499801)
[FAIL: one hour past due the loan is out of NAV, nobody called writeOff: 300000000000000000000 != 299000000000000000000] test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff() (gas: 388065)
[FAIL: next call did not revert as expected] test_M2_lockLastsTermFromTheLatestFund() (gas: 163470)
[FAIL: next call did not revert as expected] test_M2_sandwichLateRepay() (gas: 655984)
```

Passing before the fix are guards that must not regress: test_H1_lateDustRepayStillFreezes, test_M1_openLoansInsideTheTermStayInNav, test_L1L2_sharePriceSymmetricAfterLoss.

## After (fixed contract)

```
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
Suite result: ok. 12 passed; 0 failed; 0 skipped; finished in 6.09s (22.01s CPU time)
```

Full suite with the original tests: 32 passed, 0 failed (`evidence/01-fork-tests.md`), and 12 mutants of the fixed contract each turn it red.

## Residuals closed: minimum hold and strict-future NAV

| Residual | Fix in Rung.sol | Red tests on the previous contract |
|---|---|---|
| H1 same-block climb on borrowed funds (borrow 1, repay, borrow 2, repay, borrow 4 in one block) | `MIN_HOLD = 24 hours`: a repay climbs and counts only if principal equals the line, it is on time, and `block.timestamp >= borrowedAt + MIN_HOLD` (borrowedAt = dueAt - TERM); an earlier repay closes the loan and nothing more | test_H1_sameBlockClimbOnBorrowedFundsIsDead, test_H1_holdADayThenRepayOnTimeClimbs |
| M1 loan in its due hour still counted in NAV | `nav()` sums buckets for hours strictly after the current hour, so a loan past dueAt never counts | test_M1_pastDueLoanNeverCountsEvenInItsDueHour |

### Before (contract without MIN_HOLD, current-hour bucket counted)

```
[FAIL: 23h59m59s is too early: 2000000000000000000 != 1000000000000000000] test_H1_holdADayThenRepayOnTimeClimbs() (gas: 759120)
[FAIL: an instant repay does not climb: 2000000000000000000 != 1000000000000000000] test_H1_sameBlockClimbOnBorrowedFundsIsDead() (gas: 752683)
[FAIL: one second past due the principal is already out of NAV: 300000000000000000000 != 299000000000000000000] test_M1_pastDueLoanNeverCountsEvenInItsDueHour() (gas: 808331)
```

### After

```
[PASS] test_H1_holdADayThenRepayOnTimeClimbs() (gas: 1347548)
[PASS] test_H1_sameBlockClimbOnBorrowedFundsIsDead() (gas: 826480)
[PASS] test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff() (gas: 1041322)
[PASS] test_M1_pastDueLoanNeverCountsEvenInItsDueHour() (gas: 779185)
Suite result: ok. 4 passed; 0 failed; 0 skipped; finished in 7.99s (11.09s CPU time)
```

Ran 2 test suites in 6.13s (12.25s CPU time): 35 tests passed, 0 failed, 0 skipped (35 total tests). Two new mutants (MIN_HOLD check removed; current-hour bucket counted again) each turn the suite red and the restored source is green (`evidence/01-fork-tests.md`, 14 mutants). `scripts/e2e-fork.sh` warps 24 hours before the climbing repay; with that warp removed the line check fails.
