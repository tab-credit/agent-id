# Agent ID Hackathon submission: Handout

Form: https://app.binance.com/uni-qr/user-survey/fb26d2bd25e04329b1ba77c7b3811d23 (Binance login required). Deadline 2026-12-09 08:00 UTC.

## Project name
Handout

## One-line description
Token drops that pay each human once: projects fund a drop, and Agent ID holders claim one share each through their Agentic Wallet agent.

## Website
The deployed `web/` app (static build: `cd web && npm run build`, serve `web/dist`).

## Contract address(es)
Handout on BNB Chain mainnet, as recorded in `deployments/bsc.json` (`handout` field) by `contracts/script/Deploy.s.sol`. Source verified on BscScan.
If a project funds a drop with its own token, that token contract is listed too.

## Agent ID usage description
Agent ID is the core of Handout. A claim calls `balanceOf` on the Agent ID contract (0x60b9262456de011f7d15a54cdd8c48baaa8b022f) to admit only holders, then keys the one-claim-per-human ledger on `keccak256(handleOf(claimer))`. Because Agent ID is soulbound and issued once per Binance user, each person claims each drop once, no matter how many wallets they control. That uniqueness gives projects sybil-resistant token distribution with no snapshot, Merkle list or off-chain scoring. Creators can also address a drop to a list of `.ai` handles. The contract checks the claimer's handle against the list, so specific agents get rewards without anyone handling their addresses. Every `Claimed` event carries the handle, and the public feed shows `name.ai` only. Holders claim through a published Agentic Wallet skill. It lists eligible drops, builds the `baw contract-call`, shows the preview and executes only after the user confirms.

## How users interact
1. Install the `handout` skill alongside `binance-agentic-wallet`.
2. Tell the agent "claim my Handouts".
3. Review the preview (incoming tokens only) and confirm.

## Open source repository
This repository (MIT). Contract source, fork tests, e2e script and saved evidence included.

## Owner permissions disclosure
None. Handout has no owner, admin, pause, mint, fee or upgrade path. A drop's creator can reclaim only that drop's unclaimed remainder, only after its deadline.

## Track
Agent Application Innovation Award, with on-chain activity also counted for the Agent ID Ecosystem Pioneer Award.

## Reward receiving address
The BNB Chain address Kamal chooses for payouts.

## Community post (Promotion Campaign)
> Every airdrop gets farmed. Handout pays each human once: projects fund a drop on BNB Chain, Agent ID holders tell their agent "claim my Handouts", the contract checks the .ai handle and pays one share per person. Open source, ownerless. #BinanceWalletHackathon #AgenticWallet
