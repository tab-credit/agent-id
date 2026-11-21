# Design: Handout

Locked design system. Pages defer to it.

## System
- Genre: editorial utility. A paper slip handed to one person.
- Theme: custom, "warm paper, ink, one rubber-stamp red" (the brief names the noun: a handout, one slip per person).
- Structure: board of perforated ticket stubs with a claim feed of torn slips beside it; a drop page that answers one question for one wallet; a creator form that ends in a plain sentence before signing.

## Tokens
- Paper e9e1cd page, f6f0e0 slip, e0d6bc sunken. Ink 1d1a15, ink-soft 5a5346, rule c9bd9c. Stamp b8321c (one job: the verdict stamp and errors).
- Faces: Bricolage Grotesque (display and UI, tracking -0.03em on display, -0.01em on h2) and IBM Plex Mono (amounts, addresses, handles, commands; tabular figures).
- Scale (px): 12 / 14 / 16 / 20 / 28 / 44 to 72 display. Spacing on 8: 8 16 24 32 48 64. Radius 4 on slips, 999 only on dots.
- Color split 70/20/10: paper 70, ink 20, stamp 10.
- Atmosphere: static paper grain (SVG noise, 5 percent) over a flat paper ground.

## Motion
One page-load move: slips settle in with a 40ms stagger (opacity and translateY 8px). One state move: the verdict stamp presses in (scale 1.2 to 1, opacity). Press is scale 0.97. Transform and opacity only. All motion off under prefers-reduced-motion.

## Voice
Plain sentences, verbs on buttons, answer first. Amounts carry units. No acronyms without a gloss the first time.

## Refusals
No purple or violet gradient. No dark neon. No Inter. No card inside a card. No big-metric hero template. No token logos from unverified sources. No address lookups of other people: the wallet field takes the visitor's own address and shows no handle for it.

## Structure sources
Sablier tab strip and mono data, Merkl time-left column and row count, Binance Alpha key/value facts and pinned mobile action bar, Flighty two-line state then next step, Our World in Data serif display with a single red rule, Uniswap review sentence before signing.
