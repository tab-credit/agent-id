# Fork tests against the live Agent ID contract

Command: `cd contracts && forge test`. Forks BNB Chain mainnet via `https://bsc-mainnet.public.blastapi.io` (head block 135036780 at run time, 2026-11-22). Holders are real Agent ID addresses impersonated on the fork; USDT is the real BSC USDT contract. Reproduce with `node scripts/mutation-proof.mjs`.

## Green

```
Ran 20 tests for test/Rung.fork.t.sol:RungForkTest
[PASS] test_aFriendCanRepayOnTimeAndTheLineDoubles() (gas: 493467)
[PASS] test_aFriendRepayingLateDoesNotUnfreeze() (gas: 472570)
[PASS] test_backersNeedNoAgentId() (gas: 133501)
[PASS] test_backersShareDefaultsAtNav() (gas: 776556)
[PASS] test_borrowAmountBounds() (gas: 256245)
[PASS] test_emptyPoolRefusesBorrowing() (gas: 425719)
[PASS] test_feedListsLatestFirst() (gas: 694037)
[PASS] test_frozenHandleCannotBorrow() (gas: 431901)
[PASS] test_holderBorrowsFirstLine() (gas: 406800)
[PASS] test_inflationAttackFails() (gas: 192264)
[PASS] test_lateRepayClearsTheDebtButFreezesTheHandle() (gas: 457335)
[PASS] test_onTimeRepayDoublesLineToTheCap() (gas: 774235)
[PASS] test_realHoldersGetFirstLineAndOthersGetNone() (gas: 28930)
[PASS] test_rejectsFeeOnTransferToken() (gas: 2056561)
[PASS] test_repayExactlyAtDueTimeIsOnTime() (gas: 460315)
[PASS] test_secondLoanWhileOneIsOpenReverts() (gas: 389757)
[PASS] test_walletWithoutAgentIdIsRefused() (gas: 171017)
[PASS] test_withdrawRevertsWhileCashIsOut() (gas: 721237)
[PASS] test_writeOffAfterDueFreezesAndKeepsNavHonest() (gas: 504099)
[PASS] test_writtenOffDebtRepaidLaterReturnsToThePool() (gas: 514200)
Suite result: ok. 20 passed; 0 failed; 0 skipped; finished in 5.54s (19.47s CPU time)
Ran 1 test suite in 5.54s (5.54s CPU time): 20 tests passed, 0 failed, 0 skipped (20 total tests)
```

## The tests can fail

Each guard was removed in turn and the suite run. The original source was then restored and re-ran green (above).

| Mutant | Suite | Tests that turned red |
|---|---|---|
| Agent ID gate removed from statusOf | FAILED. 19 passed; 1 failed; 0 skipped | test_walletWithoutAgentIdIsRefused |
| frozen check removed from statusOf | FAILED. 15 passed; 5 failed; 0 skipped | test_aFriendRepayingLateDoesNotUnfreeze, test_frozenHandleCannotBorrow, test_lateRepayClearsTheDebtButFreezesTheHandle, test_writeOffAfterDueFreezesAndKeepsNavHonest, test_writtenOffDebtRepaidLaterReturnsToThePool |
| on-time check removed from repay | FAILED. 17 passed; 3 failed; 0 skipped | test_aFriendRepayingLateDoesNotUnfreeze, test_frozenHandleCannotBorrow, test_lateRepayClearsTheDebtButFreezesTheHandle |
| line cap removed | FAILED. 19 passed; 1 failed; 0 skipped | test_onTimeRepayDoublesLineToTheCap |
| writeOff allowed before the due time | FAILED. 19 passed; 1 failed; 0 skipped | test_writeOffAfterDueFreezesAndKeepsNavHonest |
| pool value read from raw token balance (donation inflation) | FAILED. 19 passed; 1 failed; 0 skipped | test_inflationAttackFails |
