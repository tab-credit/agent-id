# Parity

Rows are the information units the direct competitors show on the equivalent screen. Columns are Sablier (S), Galxe (G), Merkl (M), four.meme (F), Binance Alpha (B).

| Unit | S | G | M | F | B | Handout |
|---|---|---|---|---|---|---|
| Default tab is what I can claim | yes | yes (Available to claim) | no | no | no | build: board lists claimable first once an address is typed |
| Status per item for my wallet | yes | yes | yes | no | no | build: six statuses with plain reason |
| Time left per item | yes | no | yes (Time left column) | no | no | build: deadline and days left per drop |
| Count of items | no | no | yes (562) | no | no | build: drops, claims, humans served |
| Loading skeleton matching the card | yes | no | no | yes | no | build: ticket skeleton |
| Empty state with next action | no | no | no | no | no | build: empty board offers Fund a drop |
| Error state with retry | no | no | no | no | no | build: RPC error banner with Retry |
| Token symbol and amount per claim | yes | yes | yes | yes | yes | build: read on-chain |
| Token logo images | yes | yes | yes | yes | yes | skip: no hosted image source is trusted for arbitrary tokens, symbol badge renders instead |
| Live price and USD value | yes | no | yes | yes | yes | skip: no price oracle in the contract, only on-chain amounts are shown |
| Search or filter | yes | yes | yes | yes | no | build: Open, Ended, Mine filter on the board |
| Persistent primary action | yes (Create) | no | no | no | yes (Buy/Sell bar) | build: Fund a drop in header, copy bar on mobile drop page |
| Wallet balance of the creator | no | no | no | no | no | build: shown before signing |
| Amount quick chips (25/50/75/Max) | no | no | no | no | no | skip: creator types exact claims and amount, Max would lock a whole balance |
| Pre-sign summary in words | no | no | no | no | no | build: plain sentence with total lock |
| Tx pending to confirmed with link | yes | no | no | no | no | build: stepper with hash links |
| Address truncation with copy | no | no | no | no | yes | build: mono truncation and copy for token and contract |
| Contract link to explorer | no | no | no | no | yes | build: trust strip |
