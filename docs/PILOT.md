# Pilot runbook

Six steps take Rung from a clean checkout to a measured 20 USDT pilot on BNB Chain. Each step prints a result you can check before the next one starts. No step needs a private key in a file: the deployer and the funder use a Foundry keystore account named in `--account`.

One-time setup:

```bash
cast wallet import <keystore> --interactive      # creates the keystore account; enter its password at the prompt
export BSC_RPC_URL=<a BNB Chain RPC endpoint>
```

Put `ETHERSCAN_API_KEY=<your key>` in `contracts/.env` for the `--verify` flag in step 1. Enter the keystore password at each prompt and keep `ETH_PASSWORD` unset: with it exported, the read-only `cast call` commands refuse to run.

## 1. Deploy

```bash
cd contracts
forge script script/Deploy.s.sol --rpc-url bsc --account <keystore> --broadcast --verify
cd ..
```

The script deploys Rung against the live Agent ID registry and USDT, then writes `deployments/bsc.json` and `skill/rung/scripts/rung.json` with the Rung address, registry, USDT, the registry's signer and the deploy block. The broadcast record lands in `contracts/broadcast/Deploy.s.sol/56/`. `--rpc-url bsc` resolves inside `contracts/`, where `foundry.toml` maps it to `$BSC_RPC_URL`.

## 2. Preflight

Take the registry, signer and owner addresses from outside the deployment file: the Agent ID announcement and the registry's `signer()` and `owner()` reads on BscScan. The registry address is `0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`. This is the same check from the terminal:

```bash
REGISTRY=0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F
EXPECT_REGISTRY=$REGISTRY \
EXPECT_SIGNER=$(cast call $REGISTRY 'signer()(address)' --rpc-url $BSC_RPC_URL) \
EXPECT_OWNER=$(cast call $REGISTRY 'owner()(address)' --rpc-url $BSC_RPC_URL) \
RUNG_RPC=$BSC_RPC_URL ./scripts/pilot-preflight.sh deployments/bsc.json
```

It must end with `PREFLIGHT PASS`. It asserts that `distinctHandles()` reads and `join()` refuses a wallet without an Agent ID, that MAX_LINE is 4 USDT, the first line 1 USDT, the minimum loan 0.1 USDT, the lock and term 72 h and MIN_HOLD 24 h, that the registry and USDT in the file are the ones Rung points at, that the registry has code, and that the signer and owner equal what you passed. It also prints the registry's pending owner and the pool size that 4 USDT of exposure per Agent ID needs. Any `FAIL` line stops the launch.

## 3. Fund 20 USDT

```bash
RUNG=$(node -p "require('./deployments/bsc.json').rung")
USDT=0x55d398326f99059fF775485246999027B3197955
cast send $USDT 'approve(address,uint256)' $RUNG 20000000000000000000 --rpc-url $BSC_RPC_URL --account <keystore>
cast send $RUNG 'fund(uint256)' 20000000000000000000 --rpc-url $BSC_RPC_URL --account <keystore>
cast call $RUNG 'nav()(uint256)' --rpc-url $BSC_RPC_URL
```

The approval is exactly 20 USDT, and each `cast send` prints `status 1 (success)`. The last call prints `20000000000000000000 [2e19]`. The pool then covers 5 Agent IDs at the 4 USDT top rung, or 20 at the 1 USDT first line. The funder's shares unlock 72 hours after the deposit.

## 4. Run the pilot loans

Build the site against the deployment, which also writes `web/dist/agent-brief.txt` with the exact wallet commands:

```bash
(cd web && npm ci && npm run build) && cat web/dist/agent-brief.txt
```

Each pilot holder works through their Agentic Wallet agent with the `rung` skill. The first step is the free join, gas only; confirm the preview, execute, and the count goes up by one:

```bash
RUNG_RPC=$BSC_RPC_URL node skill/rung/scripts/rung.mjs join --from <wallet>
cast call $RUNG 'distinctHandles()(uint256)' --rpc-url $BSC_RPC_URL
```

The commands the skill runs for a loan are these, with the holder's wallet address:

```bash
export RUNG_RPC=$BSC_RPC_URL
node skill/rung/scripts/rung.mjs status --for <wallet>
node skill/rung/scripts/rung.mjs borrow 1 --from <wallet>
```

`status` prints `CanBorrow` and the line. `borrow` prints the terms and the `baw contract-call preview` command; the holder confirms it and runs `baw contract-call execute`. USDT lands in the wallet and `pool` shows the loan out:

```bash
node skill/rung/scripts/rung.mjs pool
```

At least 24 hours later, repay the full line on time. `repay` prints the two calls, an exact USDT approval and then the repay, each previewed and confirmed:

```bash
node skill/rung/scripts/rung.mjs repay --from <wallet>
node skill/rung/scripts/rung.mjs status --for <wallet>
```

`status` then shows `line: 2 USDT, repaid on time 1x`.

## 5. Read the pilot

```bash
RUNG_RPC=$BSC_RPC_URL node skill/rung/scripts/rung.mjs pilot-report
```

The report is read only and prints these lines:

```
pilot report: Rung <address> at block <n>
loans issued: <n> (<x> USDT borrowed, <y> USDT still open)
on-time repay rate: <p>% (<k> of <n>) against the 30% bar: <bar met (30%) | BELOW the 30% bar: ...>
written off: <n> (<x> USDT)
NAV: <x> USDT
Agent ID owner key <owner> (signer <signer>, pending owner <pending>); since block <b>: <n> owner-minted handles (adminRegister), <n> signer changes
```

Each owner-minted handle is listed below the last line with its wallet and Rung status. Add `--json` for the same numbers as JSON.

## 6. The 30 percent gate

A loan counts as repaid only when it is, so open loans hold the rate down. Wait until every pilot loan is past its 72 hour due time, then settle each unpaid loan; any account may send it:

```bash
cast send $RUNG 'writeOff(address)' <borrower> --rpc-url $BSC_RPC_URL --account <keystore>
```

Run `pilot-report` again. Read the rate once it shows `0 USDT still open`.

| Report says | Action |
|---|---|
| `bar met (30%)` | The first line stays at 1 USDT. Proceed to launch. |
| `BELOW the 30% bar` | Stop. Set `FIRST_LINE` to `0.25e18` in `contracts/src/Rung.sol`, update the first-line assertion in `scripts/pilot-preflight.sh` and the tests in the same commit, then deploy again from step 1. |

If the report lists owner-minted handles or a signer rotation during the pilot, review those handles before counting their loans.
