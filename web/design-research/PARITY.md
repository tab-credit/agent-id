# Parity: Rung and the closest designs

One row per copy block a user actually sees. Levels: must (contract fact, hidden without it), should (truthful and used), may (Rung's own choice), never (unlicensed or untrue). Sources: nimbus, nimbus home and nimbus chain (`~/Documents/nimbus`, 2026-10-14), AXIOM Status Bar (`design-research/axiom/`), coborrow (`~/Documents/projects/coborrow`, 2026-10-13), merkl, morpho, aave, uniswap (Shots in `design-research/shots/`). Every fact for the Rung column comes from `src/lib.ts`, `src/data.ts`, `src/abi.ts` and `contracts/`.

Changed since last pass: Handout's five pages, its $100 cap, 50/50 split, 10x reward, fee, fixed claim window and its own chain are gone. Rung reads and funds a live lending pool on BNB Chain; borrowing and repayment stay inside the agent workflow.

| Location | Contract fact | Nimbus | coborrow | merkl / morpho / aave / uniswap | AXIOM Status Bar | Rung | Level | Reason / source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Header | What the product is, in plain words | "Predict markets, built for the agentic era." (nav title) | "Borrow tokenized RWAs without lockups." | Aave "Earn interest on your crypto assets"; Uniswap "The world trades here"; Merkl campaign name + venue logo | One state word in a pill | "Rung" wordmark, no tagline in the bar | may | The status pill carries the live state; a second tagline competes with it |
| Header | Network named, nothing else | "SOLANA" (pill, site.sh/nimbus) | "Base Mainnet" | Morpho "Base" pill | none in the strip | "BNB Smart Chain" on chain 56, "Local fork" on 31337; no RPC or block jargon | must | Truthful network label, never a fake mainnet |
| Header | Status word | "Beta" (nav pill, site.sh/nimbus) | network pill | Morpho "Base" pill | state pill | Nav is words only: Pool, Activity, Back the pool | may | No badge without a status source; nav stays quiet |
| Strip | Pool figures, live | "5 markets open" (hero stats) | "Total TVL", "24H Volume" (dashboard cards) | Merkl "Total value locked" + "Max APR", "Market size"; Aave "Total supplied" + APY; Uniswap "Total value locked" + "24h volume"; Morpho "Total Supplied" + APY; all static or near-static | live balances | Pool NAV, cash on hand, out in loans, on-time repays, frozen count, all live from `poolStats`, `nav`, `frozenCount`, `totalRepaidOnTime` | must | The figures a backer or borrower checks first; they read the contract, not a cache |
| Home | The core promise | "Predict outcomes and get paid when you're right." | "Access onchain credit, secured by real-world assets" | Aave "Earn interest"; Merkl "the trading venue"; Uniswap "Trade crypto on the top decentralized exchange" | none | "Borrow 1 USDT on your name.ai. Repay it, your line doubles." | must | The contract starts every line at 1 USDT and doubles on each on-time repay, capped at 4 USDT |
| Home | The ladder | n/a | n/a | n/a | "RUNG 7", "Total assets 4.03 ETH" | Rung 1/2/3: 1, 2, 4 USDT with repaid-on-time notes from `LADDER` | must | Exact lines and conditions from `nextLine` and `MAX_LINE` |
| Home | Trust facts, always visible | "Non-custodial and permissionless", "Open-source smart contracts" (hero) | "No lockups. Borrow against your collateral and repay on your schedule" | Morpho "Audited by Spearbit and OpenZeppelin", "Backed by Coinbase Ventures", "Covered by $5M in security guarantees"; Merkl audits list | n/a | "No owner. No admin. No fee." + nav trust foot: no privileged key, frozen is permanent, feed shows handles only | must | `Ownable` removed; no fee function in `Rung.sol`; the freeze is permanent by design |
| Check | What the page asks for | "Check a wallet" opens a wallet sheet (nimbus.com) | "Connect wallet" (header) | Aave "Connect wallet" button top right; Morpho pill + connect | n/a | One labeled field for the Agentic Wallet address; no wallet connect, QR, or sign-in | must | The status read is public chain data; connecting would gate free information |
| Check | Status vocabulary | "Connected", "Open markets" | "Active loan", "Total locked", "LTV Ratio" | Aave positions table; coborrow loan status | state pills | Can borrow, Has loan, Overdue, Frozen, No Agent ID, from `statusOf`/`STATUS_LABEL` | must | Exact contract statuses; overdue vs frozen is the difference between repaying and losing the handle |
| Check | Open loan detail | n/a | "Total locked 0.11 USD", "LTV Ratio 0.0%", "Repay early and save" | Morpho position rows | n/a | Principal, line, repaid-on-time count, pool cash, time left on the 72h window | must | `loanOf` fields rendered verbatim; the deadline is a contract fact |
| Check | Next action | "Deposit", "Enter market" buttons on cards | "Deposit RWA" CTA | Aave supply buttons; Morpho "Deposit" | n/a | "Ask your agent" prompt + `rung borrow`/`rung repay` command to copy; site never sends borrow or repay | must | Borrow and repay live in the agent workflow per the build brief; the site only reads and explains |
| Check | Frozen state | n/a | n/a | n/a | n/a | "Frozen is permanent by design." with the handle-not-wallet explanation | must | Contract freezes the Agent ID permanently on write-off |
| Activity | What a row shows | "Holder 8XyZ...4LpQ +230.00 USDC" (token page, EVM address) | tx hash column | Merkl tx links per claim; Aave tx history | token pills | Agent ID handle + `.ai`, action verb, USDT amount, relative time; addresses never shown | must | `Borrowed`, `RepaidOnTime`, `RepaidLate`, `WrittenOff` are the only events; handles resolve via `handleOf` |
| Back | What backing means | n/a | "Deposit RWA" | Morpho "Deposit"; Aave "Supply"; Uniswap "Swap"; Merkl "Claim" | n/a | "Back the pool": fund USDT, get shares at NAV, withdraw after the 72h lock | must | `fund`/`withdraw`/`shares`/`valueOf`/`lockedUntil` are the contract's real backer path |
| Back | Wallet gating | n/a | connect | connect on every venue | n/a | EIP-1193 connect only on this page; everywhere else reads without a wallet | must | Funding is the only write path; gating reads would hide public data |
| Copy | Second person | "you" throughout (nimbus) | "your collateral" | "your crypto assets" (Aave) | none | "your name.ai", "your line", "your agent" | should | Speaks to the Agent ID holder, not a trader or a pool admin |
| Copy | Fear and reward words | none found | none | Merkl "APY", "rewards"; Morpho "earn" | none | none: no APY promise, no "guaranteed", no prize language | never | Returns are not promised anywhere in the contract copy; yields depend on repayments |
| Nav | Destinations | Home / Portfolio / Activity / Points / Referrals (nimbus mobile nav) | Markets / Dashboard / Portfolio / Rewards | Merkl "Explore Rewards"; Aave "Markets Dashboard" | n/a | Pool (home), Activity, Back the pool | may | Three destinations cover the whole product; no dead links |
| Empty states | Nothing yet | n/a | n/a | n/a | n/a | "No activity yet. The first borrow writes the first line."; "No shares yet. The first fund mints at 1:1." | should | States name the contract truth (first mint is 1:1, first borrow writes the first line) |

## Copy dispositions for Rung

Changed since last pass: every Handout row was re-sourced to Rung contract facts. The address-check flow is unchanged in shape but now reads `statusOf`, `loanOf`, `lineOf`, `handleOf` and `poolStats`.

| Copy | Source | Disposition | Reason |
| --- | --- | --- | --- |
| Borrow 1 USDT on your name.ai. Repay it, your line doubles. | `contracts/Rung.sol` ladder, `LADDER` | keep | The whole product in one sentence; every number is a contract constant |
| Check your line | brief | keep | The address flow's CTA |
| Back the pool | brief | keep | Funding is the only write path on the site |
| The pool, live | `poolStats`, `nav` | keep | Figures render only when the contract read succeeds |
| Can borrow / Has loan / Overdue / Frozen / No Agent ID | `statusOf` | keep | Exact statuses from the contract |
| Ask your agent / Or run the CLI | brief: agent workflow owns borrow and repay | keep | The site never sends those transactions; prompts and `rung` commands are the handoff |
| No owner. No admin. No fee. | contract: no `Ownable`, no fee path | keep | The trust claim a lender checks first |
| Frozen is permanent by design. | `freeze` in `Rung.sol` | keep | The deterrent that makes the ladder honest |
| Borrowed / Repaid on time / Repaid late / written off | `Borrowed`, `RepaidOnTime`, `RepaidLate`, `WrittenOff` events | keep | Exact event vocabulary; handles only, no addresses |
| First fund mints at 1:1 | `fund` pricing in `Rung.sol` | keep | True at zero shares; NAV pricing after |
| Lend to the ladder | brief | keep | What a backer's USDT does |
| Handout strings (handout, pot, split, claim, top-up, $100 cap) | removed from `web/` | purge | Handout is retired; none of its vocabulary describes Rung |
