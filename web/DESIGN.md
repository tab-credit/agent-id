# Design: Tab

Locked design system. Pages defer to it.

## Idea
The tab kept under your name behind the counter. The live count of Agent IDs on Tab is written as chalk tally marks on a board, five to a gate, one mark per name. A tab that is never settled stays on the board for good.

## System
- Direction: the sentence is the layout. The hero is one sentence, "Put it on my tab", with a strip of a real 1901 general store ledger standing where the last word would be.
- Ground: cool stone (e4e6e2), surface step d3d6d1, ink 14191b. The board is a field of slate (1e2629) with chalk (eef1ee). One accent, chalk-yellow e1ac10, on the action only.
- Type: Schibsted Grotesk throughout, weight 800 at tracking -0.045em for display. Five sizes: 14, 20, 32, a fluid head size, a display size. IBM Plex Mono only inside command boxes.
- Corners square. No rules, no shadows, no gradients.
- Pictures: public domain and CC archive photographs of counters, ledgers and tally sticks, credited in the footer.

## Motion
The ledger strip opens like a shutter, the tally marks are drawn in stroke by stroke, each section rises once as it enters, the hardware store aisle drifts. Transform and opacity only, all off under prefers-reduced-motion.

## Routes
#/ home (hero with live board and Join Tab, pool in one sentence, four agent commands on a slider, lines table, latest activity, check, questions), #/check, #/feed, #/back.
