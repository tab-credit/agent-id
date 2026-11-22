# Pilot runbook

Five steps take Rung from a clean checkout to a measured 20 USDT pilot on BNB Chain. Each step prints a result you can check before the next one starts. No step below needs a private key in a file: the deployer and the funder use a Foundry keystore account named in `--account`.

```bash
export BSC_RPC_URL=<a BNB Chain RPC endpoint>
```

## 1. Deploy

```bash
cd contracts
forge script script/Deploy.s.sol --rpc-url bsc --account <keystore> --broadcast --verify
cd ..
```

The script deploys Rung against the live Agent ID registry and USDT, then writes `deployments/bsc.json` and `skill/rung/scripts/rung.json` with the Rung address, registry, USDT, the registry's signer and the deploy block.

## 2. Preflight

Take the registry, signer and owner addresses from outside the deployment file: the Agent ID announcement and the registry's `signer()` and `owner()` reads on BscScan. The preflight compares the chain to them and to the file.

```bash
EXPECT_REGISTRY=<registry> EXPECT_SIGNER=<signer> EXPECT_OWNER=<owner> \
  ./scripts/pilot-preflight.sh deployments/bsc.json
```

It must end with `PREFLIGHT PASS`. It asserts that MAX_LINE is 4 USDT, the first line 1 USDT, the minimum loan 0.1 USDT, the lock and term 72 h and MIN_HOLD 24 h, that the registry and USDT in the file are the ones Rung points at, that the registry has code, and that the signer and owner equal what you passed. It also prints the pool size that 4 USDT of exposure per Agent ID needs. Any `FAIL` line stops the launch.

## 3. Fund 20 USDT

```bash
RUNG=$(node -p "require('./deployments/bsc.json').rung")
USDT=0x55d398326f99059fF775485246999027B3197955
cast send $USDT 'approve(address,uint256)' $RUNG 20000000000000000000 --rpc-url bsc --account <keystore>
cast send $RUNG 'fund(uint256)' 20000000000000000000 --rpc-url bsc --account <keystore>
cast call $RUNG 'nav()(uint256)' --rpc-url bsc
```

The approval is exactly 20 USDT. The last call returns `20000000000000000000`. The pool then covers 5 Agent IDs at the 4 USDT top rung, or 20 at the 1 USDT first line. The funder's shares unlock 72 hours after the deposit.

## 4. Read the pilot

```bash
RUNG_RPC=$BSC_RPC_URL node skill/rung/scripts/rung.mjs pilot-report
```

The report is read only. It prints loans issued with USDT borrowed and still open, the on-time repay rate against the 30 percent bar, the written-off count, the pool NAV, and the handles the Agent ID owner key minted and any signer rotation since the deploy block. Add `--json` for the same numbers as JSON.

## 5. The 30 percent gate

Read the rate once "still open" is 0 USDT, so every loan has repaid or fallen due; a loan still open counts as not yet repaid and holds the rate down until it settles.

| Report says | Action |
|---|---|
| `bar met (30%)` | The first line stays at 1 USDT. Proceed to launch. |
| `BELOW the 30% bar` | Stop. Set `FIRST_LINE` to `0.25e18` in `contracts/src/Rung.sol`, update the first-line assertion in `scripts/pilot-preflight.sh` and the tests in the same commit, then deploy again from step 1. |

If the report lists owner-minted handles or a signer rotation during the pilot, review those handles before counting their loans.
