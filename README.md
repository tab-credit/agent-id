# Tab

**Open a tab on your name.ai. Settle it on time and your tab doubles.**

Live on BNB Chain: [tab-credit.vercel.app](https://tab-credit.vercel.app) · contract [`0xa5A063e684D36f9CdE0f5122693085609a68Af4f`](https://bscscan.com/address/0xa5A063e684D36f9CdE0f5122693085609a68Af4f#code) (verified on BscScan; the verified contract source is named Rung)

Tab is a BNB Chain contract that lends USDT to Agent ID holders. Every holder starts with a 1 USDT line, interest free, due in 72 hours. Hold the loan at least a day, repay the full line on time, and your line doubles: 1, 2, 4 USDT. A smaller loan, or a repayment inside the first day, keeps the line, and the smallest loan is 0.1 USDT, so tiny or same-block loans cannot farm the ladder. A late repayment freezes that Agent ID for good: a tab you never settle stays on the board. The record is keyed on the holder's Agent ID handle, which is soulbound: it cannot move to another wallet, and a wallet that holds one cannot take a second. That gives one line per handle, a worst-case exposure of 4 USDT per handle, and a sybil cost of one Binance account per handle. The registry's owner and signer keys decide who receives a handle and Tab trusts them, so a new line needs a new handle on a new wallet.

- Join for gas only: one call puts your Agent ID on Tab, moves no funds and creates no debt. The home page counts Agent IDs on Tab live from the chain.
- Ownerless, immutable contract: no admin, no pause, no fee, no upgrade.
- Borrow and repay with one sentence to your Binance Agentic Wallet agent. Each transaction shows a preview and waits for your yes.
- Every repayment writes to a public ledger of Agent ID repayment history that grows with each loan.
- Backers fund the pool and hold shares of it. Backers fund loans; defaults reduce the pool.

## How Agent ID drives every step

| Step | Agent ID call | What it decides |
|---|---|---|
| Who can join | `balanceOf(member) > 0`, record keyed on `keccak256(handleOf(member))` | One handle joins once; a frozen handle cannot join |
| Who can borrow | `balanceOf(borrower) > 0` | Only Agent ID holders have a line |
| One line per handle | `keccak256(handleOf(borrower))` keys the borrower record | One handle, one line, one loan at a time |
| The ladder | full-line on-time repayments recorded on the handle | The line climbs 1, 2, 4 USDT |
| Consequence | a late repayment sets `frozen` on the handle | A soulbound handle cannot move to another wallet, so a frozen handle stays frozen |
| Feed | events carry the handle; the feed shows `name.ai` only | Social proof without exposing anyone's address |

Agent ID contract: [`0x60b9262456de011f7d15a54cdd8c48baaa8b022f`](https://bscscan.com/address/0x60b9262456de011f7d15a54cdd8c48baaa8b022f) (SPACE ID Agent ID, 248,109 holders on BscScan, 2026-11-21).

## Join free

`join()` is the first step: it records your Agent ID handle on Tab for the price of gas. No funds move, no debt is created and your line stays exactly as it was. `distinctHandles()` counts every handle that has joined or borrowed, once each.

Tell your agent **"Join Tab"**: it runs `node scripts/tab.mjs join --from <your address>`, shows the `baw contract-call preview` and executes only after your yes. A browser wallet that holds an Agent ID can press **Join Tab** on the home page. A web build with a mainnet deployment also serves `agent-brief.txt` at the site root, with the exact `baw contract-call` commands for join, borrow and repay generated from `deployments/bsc.json`.

## Borrow with your agent

```bash
npx skills add binance/binance-skills-hub/skills/binance-web3/binance-agentic-wallet   # baw wallet skill
npx skills add https://github.com/oldcodeeeee/agent-id-hackathon-28ac57/skill/tab                                                  # Tab skill
```

Then tell your agent: **"Open my tab."** (or "Borrow my first dollar.") It runs this flow from [`skill/tab/SKILL.md`](skill/tab/SKILL.md):

1. `baw wallet address` and `baw wallet agent-id` confirm your Agent ID.
2. `node scripts/tab.mjs status --for <your address>` shows your line and status; ask **"Check my tab"** any time.
3. `node scripts/tab.mjs borrow 1 --from <your address>` prints the exact call:
   ```
   baw contract-call preview --binanceChainId 56 --from <you> --to <Tab> --value 0 --inputData 0xc5ebeaec…0de0b6b3a7640000 --json
   ```
4. The agent tells you the due time and the freeze rule, shows the preview (balance changes, risks), waits for your yes, then runs `baw contract-call execute`.

To repay, say **"Settle my tab."** `node scripts/tab.mjs repay --from <your address>` prints two calls: an approval of exactly the principal in USDT, then `repay()`. Each gets its own preview and its own yes. Repaid after a day's hold and before the due time, your line doubles and your Agent ID is ready for the next, larger line.

Contract calls from an Agentic Wallet use Developer Mode (Binance App > Agentic Wallet > Settings > Developer Mode). The skill checks it before building anything.

## Back the pool

From the web app (`web/`) with any browser wallet, or directly:

```bash
# fund 300 USDT: approve exactly 300, then fund
cast send 0x55d398326f99059fF775485246999027B3197955 'approve(address,uint256)' <Tab> 300000000000000000000
cast send <Tab> 'fund(uint256)' 300000000000000000000
```

Backers receive shares at the pool's current value (first deposit 1:1). `withdraw(shares)` pays `shares * NAV / totalShares` in USDT from cash on hand, from 72 hours after your latest deposit. NAV stops counting a loan the moment it falls due, so a backer never exits at a stale price. Backers fund loans; defaults reduce the pool. Pool accounting is internal, so USDT sent straight to the contract is outside the pool and cannot move the share price.

## Contract

[`contracts/src/Rung.sol`](contracts/src/Rung.sol)

| Function | Who | Effect |
|---|---|---|
| `join()` | Agent ID holder, not frozen, once per handle | Records the handle and emits `Joined` with it. Gas only: no funds, no debt, no change to any line |
| `borrow(amount)` | Agent ID holder, not frozen, no open loan | Sends 0.1 USDT up to `lineOf` USDT, due in 72 hours |
| `repay()` | the borrower (approve exactly the principal first) | Held at least 24 hours, on time and equal to the full line: line doubles, capped at 4 USDT. Earlier: loan closes, line stays. Late: debt cleared, Agent ID frozen |
| `repayFor(borrower)` | anyone | Pays a borrower's open loan, for example a friend covering it; a late loan stays frozen |
| `writeOff(borrower)` | anyone, after the due time | Removes the loan from the pool's books and freezes the handle; a later repayment returns the USDT to the pool |
| `fund(amount)` / `withdraw(shares)` | anyone | Backer deposits and withdrawals at NAV; shares unlock 72 hours after the latest deposit |
| `statusOf`, `lineOf`, `loanOf`, `poolStats`, `nav`, `valueOf`, `recentEvents`, `distinctHandles`, `joinedOf` | view | Board, feed and eligibility |

`statusOf` returns `CanBorrow`, `HasLoan`, `Overdue`, `Frozen`, `NoAgentId` or `PoolEmpty`.

**Permissions.** The contract has no owner. Nobody can mint, pause, freeze, change the line, set a fee or withdraw pool funds. A freeze happens only through the repayment rules above. Borrowing sends USDT to the borrower and takes nothing but gas; repaying pulls exactly the approved principal.

## Proof

| Check | Command | Result |
|---|---|---|
| Fork tests against the live Agent ID contract and real BSC USDT | `cd contracts && forge test` | 43/43 pass ([evidence/01-fork-tests.md](evidence/01-fork-tests.md)) |
| Tests that can fail | 20 guards removed one at a time: Agent ID gate, frozen check, on-time check, line cap, write-off timing, share-price guard, the join gates and the once-per-handle count among them | each mutant turns a test red, restored source is green ([evidence/01-fork-tests.md](evidence/01-fork-tests.md), `node scripts/mutation-proof.mjs`) |
| Full flow on a BSC mainnet fork | `./scripts/e2e-fork.sh` | 115 checks: deploy, real holders join for gas only, 300 USDT pool, borrow and repay with the CLI's calldata, line 1 to 2, an unpaid loan is written off and its holder frozen, an address without Agent ID is refused ([evidence/02-e2e-fork.md](evidence/02-e2e-fork.md)) |

## Repo

```
contracts/       Foundry project: Rung.sol, fork tests, Deploy.s.sol
skill/tab/     Agentic Wallet skill + zero-dependency CLI (Node 18+)
web/             join meter, live pool panel, line check, feed, backer console
scripts/         e2e-fork.sh, e2e-web.sh, mutation-proof.mjs, pilot-preflight.sh
evidence/        saved outputs of the runs above
archive/handout/ the earlier Handout drops contract, kept for history
```

## Deploy

```bash
cd contracts
forge script script/Deploy.s.sol --rpc-url https://bsc-dataseed.bnbchain.org --account <keystore> --broadcast \
  --verify --verifier etherscan --etherscan-api-key $ETHERSCAN_API_KEY
```

Writes `deployments/bsc.json` and `skill/tab/scripts/tab.json`, which the skill and web app read.

MIT licensed.
