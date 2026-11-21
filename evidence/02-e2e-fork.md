# End-to-end run on a BNB Chain mainnet fork

Command: `./scripts/e2e-fork.sh` (exit 0). Anvil forks BNB Chain mainnet; the Agent ID contract, USDT and the two claimers are the real mainnet ones. Claimer handles are redacted here (`<holder-A>`, `<holder-B>`); rerun the script to see them.

The claim in step 5 sends exactly the `inputData` the CLI printed in step 4, which is what `baw contract-call execute` broadcasts after the user confirms the preview.

```
fork head: 134838753 (forked from BNB Chain mainnet via https://bsc-mainnet.public.blastapi.io)

== deploy Handout
Handout: 0x28864d307E52264b26b646D19295554955b6437D
PASS: points at live Agent ID 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F

== creator funds drops
PASS: 3 drops funded

== agent lists drops for holder A (CLI)
#2  0.05 BNB each  0/1 claimed  until 2026-11-28T06:25Z  [named handles] Thank-you drop for one named agent
     you: NotListed (this drop is addressed to a list of handles and yours is not on it)
#1  1 USDT each  0/5 claimed  until 2026-11-28T06:25Z  5 x 1 USDT for Agent ID holders
     you: Claimable (you can claim this drop)
#0  0.01 BNB each  0/3 claimed  until 2026-11-28T06:25Z  Launch drop: 0.01 BNB, one per human
     you: Claimable (you can claim this drop)

== agent builds the claim for drop #1 (CLI)
<holder-A>.ai can claim 1 USDT from drop #1 "5 x 1 USDT for Agent ID holders".
Preview it (shows the parsed tx and risks, nothing is sent):
  baw contract-call preview --binanceChainId 56 --from 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D --to 0x28864d307e52264b26b646d19295554955b6437d --value 0 --inputData 0x379607f50000000000000000000000000000000000000000000000000000000000000001 --json
Then, after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json
inputData: 0x379607f50000000000000000000000000000000000000000000000000000000000000001

== holder A sends exactly that calldata (what baw contract-call execute broadcasts)
PASS: holder A received exactly 1 USDT (balance 0 -> 1000000000000000000)

== same Agent ID tries again
Drop #1: AlreadyClaimed (your Agent ID already claimed this drop)
PASS: CLI refuses (exit 2)
PASS: contract reverts the second claim

== wallet without Agent ID
Drop #1: NoAgentId (this address holds no Agent ID; claim one in the Binance App (Wallet > Agent ID))
PASS: contract reverts NoAgentId

== handle-addressed drop #2
Drop #2: NotListed (this drop is addressed to a list of handles and yours is not on it)
PASS: unlisted handle reverts NotListed
PASS: listed handle received 0.05 BNB

== holder B also takes the native drop #0
PASS: claimed

== feed and stats (CLI)
2026-11-21T06:25:21.000Z  <holder-B>.ai claimed drop #0
2026-11-21T06:25:20.000Z  <holder-B>.ai claimed drop #2
2026-11-21T06:25:18.000Z  <holder-A>.ai claimed drop #1
3 drops, 3 claims, 2 unique Agent ID holders served
PASS: uniqueHumans = 2 after 3 claims by 2 people

== deadline passes; creator reclaims the rest
PASS: creator got back the 4 unclaimed USDT
PASS: contract holds no USDT

E2E PASS
```
