# Fork tests against the live Agent ID contract

Command: `cd contracts && forge test -vv` (forks BNB Chain mainnet via `https://bsc-rpc.publicnode.com`, head block 134838324 on 2026-11-21). Claimers are real Agent ID holder addresses impersonated on the fork; the "farmer" is a fresh address with no Agent ID.

## Green

```
Compiler run successful!

Ran 10 tests for test/Handout.fork.t.sol:HandoutForkTest
[PASS] test_capIsEnforced() (gas: 276018)
[PASS] test_creatorReclaimsRemainderAfterDeadlineOnly() (gas: 296357)
[PASS] test_dropsAreIsolated() (gas: 449244)
[PASS] test_handleListedDropOnlyPaysNamedHandles() (gas: 314575)
[PASS] test_holderClaimsNativeOncePerHandle() (gas: 304042)
[PASS] test_realHoldersAreRecognised() (gas: 19619)
[PASS] test_rejectsBadParams() (gas: 168862)
[PASS] test_rejectsFeeOnTransferToken() (gas: 378472)
[PASS] test_usdtDropPaysHolders() (gas: 332761)
[PASS] test_walletWithoutAgentIdIsRefused() (gas: 129568)
Suite result: ok. 10 passed; 0 failed; 0 skipped; finished in 2.84s (7.25s CPU time)

Ran 1 test suite in 2.85s (2.84s CPU time): 10 tests passed, 0 failed, 0 skipped (10 total tests)
```

## The tests can fail

Each guard was removed in turn, the suite was run, and the original source was restored.

## Mutant 1: double-claim guard removed
    [PASS] test_capIsEnforced() (gas: 275755)
    [PASS] test_creatorReclaimsRemainderAfterDeadlineOnly() (gas: 296094)
    [PASS] test_dropsAreIsolated() (gas: 448718)
    [PASS] test_handleListedDropOnlyPaysNamedHandles() (gas: 314312)
    [FAIL: assertion failed: 0 != 7] test_holderClaimsNativeOncePerHandle() (gas: 296623)
    [PASS] test_realHoldersAreRecognised() (gas: 19619)
    [PASS] test_rejectsBadParams() (gas: 168862)
    [PASS] test_rejectsFeeOnTransferToken() (gas: 378472)
    [PASS] test_usdtDropPaysHolders() (gas: 332498)
    [PASS] test_walletWithoutAgentIdIsRefused() (gas: 129568)
    Suite result: FAILED. 9 passed; 1 failed; 0 skipped; finished in 3.32s (8.07s CPU time)
    Ran 1 test suite in 3.33s (3.32s CPU time): 9 tests passed, 1 failed, 0 skipped (10 total tests)
    [FAIL: assertion failed: 0 != 7] test_holderClaimsNativeOncePerHandle() (gas: 296623)

## Mutant 2: Agent ID gate removed
    [PASS] test_capIsEnforced() (gas: 272974)
    [PASS] test_creatorReclaimsRemainderAfterDeadlineOnly() (gas: 293313)
    [PASS] test_dropsAreIsolated() (gas: 445156)
    [PASS] test_handleListedDropOnlyPaysNamedHandles() (gas: 308488)
    [PASS] test_holderClaimsNativeOncePerHandle() (gas: 297869)
    [PASS] test_realHoldersAreRecognised() (gas: 19619)
    [PASS] test_rejectsBadParams() (gas: 168862)
    [PASS] test_rejectsFeeOnTransferToken() (gas: 378472)
    [PASS] test_usdtDropPaysHolders() (gas: 329718)
    [FAIL: assertion failed: 0 != 5] test_walletWithoutAgentIdIsRefused() (gas: 129101)
    Suite result: FAILED. 9 passed; 1 failed; 0 skipped; finished in 2.73s (3.97s CPU time)
    Ran 1 test suite in 2.73s (2.73s CPU time): 9 tests passed, 1 failed, 0 skipped (10 total tests)
    [FAIL: assertion failed: 0 != 5] test_walletWithoutAgentIdIsRefused() (gas: 129101)

Restored source re-ran green (above).
