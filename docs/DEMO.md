# Handout demo script (90 seconds)

Setup: two windows side by side. Left, the Handout web app on the board. Right, a terminal running an agent with the `binance-agentic-wallet` and `handout` skills, signed in to an Agentic Wallet that holds an Agent ID and has Developer Mode on.

| Time | On screen | Voice |
|---|---|---|
| 0:00 | Board: live drops as paper tickets, counters for drops, claims, unique humans | "Every airdrop has the same problem. One farmer with five hundred wallets takes five hundred shares." |
| 0:08 | Zoom on the "1 per human" stamp on a drop | "Handout fixes that with Agent ID. Every Binance user gets one, it cannot be transferred, and our contract lets each one claim a drop once." |
| 0:18 | Create page: token USDT, 1 per claim, 50 claims, 14 days, title. Summary line: "You lock 50 USDT. 50 different Agent ID holders can each claim 1 USDT." | "A project funds a drop in one transaction. The approval is exact, never unlimited." |
| 0:30 | Wallet confirms, drop appears on the board | "It is live. No snapshot, no Merkle list, no sybil scoring service." |
| 0:36 | Terminal: user types "claim my Handouts" | "Now the holder's side. They do not open a website. They ask their agent." |
| 0:42 | Agent runs `baw wallet agent-id`, then `handout drops --for`, and lists the new drop as Claimable | "The agent checks their Agent ID and finds the drops they can claim." |
| 0:50 | Agent shows the `baw contract-call preview`: incoming 1 USDT, no risks, then asks "Confirm?" | "It previews the exact call. Tokens only come in, nothing goes out but gas. The user confirms." |
| 0:58 | `execute` returns a tx hash; board feed shows `<handle>.ai claimed drop #N` | "Claimed. The feed shows the handle, never the address." |
| 1:05 | Agent tries again: "AlreadyClaimed". A second wallet without Agent ID: "NoAgentId" | "Ask twice and the contract says no. Bring a wallet without an Agent ID and it says no." |
| 1:14 | Create page: a named drop for three `.ai` handles | "Drops can also pay named agents. Reward alice.ai for a bug report without asking for her address." |
| 1:22 | BscScan verified contract, "no owner" line in the code | "Open source, verified, ownerless. Handout: token drops that pay each human once." |

Recording notes: record the terminal at 125% zoom. Keep the BscScan tab preloaded. The repeat-claim and no-Agent-ID refusals can come from `node scripts/handout.mjs status` when only one Agentic Wallet is available.
