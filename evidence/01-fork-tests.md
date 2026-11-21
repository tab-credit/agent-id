# Fork tests against the live Agent ID contract

Command: `cd contracts && forge test -vv`. Forks BNB Chain mainnet via `https://bsc-mainnet.public.blastapi.io` at head block 134839632 on 2026-11-21. The claimers are real Agent ID holder addresses, impersonated on the fork. The "farmer" is a fresh address with no Agent ID.

## Green

```
Compiler run successful!

Ran 11 tests for test/Handout.fork.t.sol:HandoutForkTest
[PASS] test_capIsEnforced() (gas: 281741)
[PASS] test_creatorReclaimsRemainderAfterDeadlineOnly() (gas: 311502)
[PASS] test_dropsAreIsolated() (gas: 452676)
[PASS] test_handleListedDropOnlyPaysNamedHandles() (gas: 324176)
[PASS] test_holderClaimsNativeOncePerHandle() (gas: 309814)
[PASS] test_realHoldersAreRecognised() (gas: 19713)
[PASS] test_rejectsBadParams() (gas: 216172)
[PASS] test_rejectsFeeOnTransferToken() (gas: 383495)
[PASS] test_rejectsUnregisteredOrMistypedHandles() (gas: 62246)
[PASS] test_usdtDropPaysHolders() (gas: 335455)
[PASS] test_walletWithoutAgentIdIsRefused() (gas: 134955)
Suite result: ok. 11 passed; 0 failed; 0 skipped; finished in 3.26s (9.85s CPU time)

Ran 1 test suite in 3.26s (3.26s CPU time): 11 tests passed, 0 failed, 0 skipped (11 total tests)
```

## The tests can fail

Each guard was removed in turn and the suite was run. The original source was then restored and re-ran green (above).

### Mutant: double-claim guard removed
```
[FAIL: assertion failed: 0 != 7] test_holderClaimsNativeOncePerHandle() (gas: 304966)
Suite result: FAILED. 10 passed; 1 failed; 0 skipped; finished in 3.67s (8.62s CPU time)
[FAIL: assertion failed: 0 != 7] test_holderClaimsNativeOncePerHandle() (gas: 304966)
```

### Mutant: Agent ID gate removed
```
[FAIL: assertion failed: 0 != 5] test_walletWithoutAgentIdIsRefused() (gas: 134259)
Suite result: FAILED. 10 passed; 1 failed; 0 skipped; finished in 3.64s (8.31s CPU time)
[FAIL: assertion failed: 0 != 5] test_walletWithoutAgentIdIsRefused() (gas: 134259)
```

### Mutant: registered-handle check removed
```
[FAIL: next call did not revert as expected] test_rejectsUnregisteredOrMistypedHandles() (gas: 151608)
Suite result: FAILED. 10 passed; 1 failed; 0 skipped; finished in 3.72s (7.76s CPU time)
[FAIL: next call did not revert as expected] test_rejectsUnregisteredOrMistypedHandles() (gas: 151608)
```
