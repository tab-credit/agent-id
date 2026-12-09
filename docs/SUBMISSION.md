# Agent ID Hackathon submission: Tab

Form: https://app.binance.com/uni-qr/user-survey/fb26d2bd25e04329b1ba77c7b3811d23 (Binance login required). Deadline 2026-12-09 08:00 UTC.

## Project name
Tab

## One-line description
Open a tab on your name.ai. Settle it on time and your tab doubles.

## Website
https://tab-credit.vercel.app (agent commands at https://tab-credit.vercel.app/agent-brief.txt)

## Demo video
https://youtu.be/10ho4aaaCQk

## X
https://x.com/tabforai

## Contract address(es)
Tab on BNB Chain mainnet: `0xa5A063e684D36f9CdE0f5122693085609a68Af4f` (https://bscscan.com/address/0xa5A063e684D36f9CdE0f5122693085609a68Af4f#code), source verified on BscScan (exact match; the verified contract source is named Rung), deployed at block 138220507.
The lent asset is BSC USDT (0x55d398326f99059fF775485246999027B3197955), listed as well.

## Agent ID usage description
Agent ID is the core of Tab. A holder's first step is `join()`: gas only, once per handle, recorded on `keccak256(handleOf(member))`, and counted in the public `distinctHandles()`. A borrow calls `balanceOf` on the Agent ID contract (0x60b9262456de011f7d15a54cdd8c48baaa8b022f) to admit only holders, then keys the borrower record on `keccak256(handleOf(borrower))`: the line, the on-time repayments and the frozen flag all live on the handle. Because Agent ID is soulbound, each handle has one line, a handle cannot move between wallets, and a late repayment freezes it for good; a new line needs a new handle, which costs a Binance account, and the registry keys decide who receives one. That makes unsecured micro-credit possible: 1 USDT first, doubling to 2 and 4 each time a full line is held a day and repaid on time, so the contract builds a repayment history for Agent IDs that grows with every loan. Every `Joined`, `Borrowed`, `Repaid` and `WrittenOff` event carries the handle, and the public feed shows `name.ai` only. Holders join, borrow and repay through a published Agentic Wallet skill. It checks the line, states the due time and the freeze rule, builds each `baw contract-call`, shows the preview and executes only after the user confirms every transaction. Backers fund the pool through the web app.

## How users interact
1. Install the `tab` skill alongside `binance-agentic-wallet`.
2. Tell the agent "join Tab". Review the preview (gas only, no funds move) and confirm.
3. Tell the agent "open my tab" (or "borrow my first dollar"). Review the preview (1 USDT in, no fee, due in 72 hours) and confirm.
4. Tell the agent "settle my tab". Confirm the exact-amount approval, then the repayment. Held a day and repaid on time, the line doubles.

## Open source repository
https://github.com/oldcodeeeee/agent-id-hackathon-28ac57 (MIT). Contract source, fork tests, mutation proof, e2e script and saved evidence included.

## Owner permissions disclosure
None. Tab has no owner, admin, pause, mint, fee or upgrade path. Nobody can freeze or unfreeze an Agent ID except through the repayment rules in the contract, and nobody can withdraw pool funds except backers redeeming their own shares.

## Track
Agent Application Innovation Award, with on-chain activity also counted for the Agent ID Ecosystem Pioneer Award.

## Reward receiving address
The BNB Chain address Kamal chooses for payouts.

## Community post (Promotion Campaign)
> Many Agent ID wallets hold pocket change. Tab puts 1 USDT on their name.ai: settle your tab on time and the line doubles to 2, then 4. Join free, open your tab and settle it by telling your agent. Open source, ownerless. #BinanceWalletHackathon #AgenticWallet
