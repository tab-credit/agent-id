# Rung demo script (90 seconds)

Setup: two windows side by side. Left, the Rung web app on the home panel. Right, a terminal running an agent with the `binance-agentic-wallet` and `rung` skills, signed in to an Agentic Wallet that holds an Agent ID and has Developer Mode on.

| Time | On screen | Voice |
|---|---|---|
| 0:00 | Home: the line "Borrow 1 USDT on your name.ai. Repay it, your line doubles." and the live pool panel read from BSC | "The median Agent ID wallet we sampled holds about twenty-three cents. A name, and no capital." |
| 0:08 | The ladder: three rungs, 1, 2, 4 USDT | "Rung lends against the name. One dollar first. Repay it and the line doubles." |
| 0:16 | Terminal: user types "borrow my first dollar" | "The holder does not open a website. They ask their agent." |
| 0:22 | Agent runs `baw wallet agent-id`, then `rung status`, and reports CanBorrow, line 1 USDT | "It checks the Agent ID and the line." |
| 0:30 | Agent states: "1 USDT, no fee, due in 72 hours. Hold it a day, repay on time and your line doubles. Repay late and this name is frozen for good." Then shows the `baw contract-call preview`: incoming 1 USDT, no risks | "It says the due time and the rule before anything is signed, then shows the preview." |
| 0:40 | User says yes. `execute` returns a tx hash; the panel's loans-out ticks up, the feed shows `<handle>.ai borrowed 1 USDT` | "One dollar lands. The feed shows the handle, never the address." |
| 0:50 | A day on, the same user: "repay my Rung loan". Agent shows two calls: approve exactly 1 USDT, then repay. Confirms each | "Repaying is two confirmed calls. The approval is exactly one dollar, never unlimited." |
| 1:02 | Status reads line 2 USDT; the feed shows `<handle>.ai repaid on time`; panel repaid count goes up | "Repaid on time. The line is now two dollars." |
| 1:10 | Terminal: a wallet without an Agent ID asks to borrow and gets NoAgentId; a frozen handle gets Frozen | "No Agent ID, no line. A late name stays frozen, and a soulbound name cannot be swapped for a clean one." |
| 1:20 | Back page: backer approves and funds the pool, shares and NAV update. BscScan verified contract, "no owner" line in the code | "Backers fund the loans. Open source, verified, ownerless. Rung: borrow 1 USDT on your name.ai." |

Recording notes: record the terminal at 125% zoom. Keep the BscScan tab preloaded. The refusal clips can come from `node scripts/rung.mjs status --for <address>` when only one Agentic Wallet is available.
