# Design: Tab

Locked design system. Pages defer to it.

## Idea
A DeFi borrow market for Agent ID holders: dark, dense, data first, app chrome in the family of Morpho, Aave and the Binance Web3 Wallet. The live pool, the credit ladder and the activity table carry the page.

## System
- Font: Inter, tabular numbers everywhere. Sizes 12, 14, 16, 20, 28, 40 only.
- Colour: ground 0B0E11, panel 14181F, raised 1C212A, border 262C36, text EAECEF, secondary 848E9C. Accent FCD535 for primary buttons, focus and the reached rung. Success 2EBD85, danger F6465D, warning F0B90B for due soon and the write-off line.
- Shape: 12px panels with 1px borders, 8px buttons and inputs. No gradients, no glow, no shadows.
- Top bar 64px: Tab wordmark with a rounded tab mark, nav Borrow, Activity, Supply, Check, network chip with live block number, connect button.

## Routes
- #/ Borrow market: header, four-metric stat strip, Your tab panel (address, status, credit ladder 1, 2, 4 USDT, Join Tab, Open tab, Settle tab, copyable agent prompt) beside Live activity, How Tab works, contract footer.
- #/check the Your tab panel at full width.
- #/feed full activity table.
- #/back Supply: pool stats, amount with MAX, approve then supply, position, 72 hour lock.

## Mobile
At 390 everything stacks, the stat strip is 2x2, the activity table becomes list rows, the nav scrolls in its own row.
