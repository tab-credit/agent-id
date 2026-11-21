# Handout

**Token drops that pay each human once, claimed by your agent.**

Handout is a BNB Chain contract that holds token drops funded by projects. Any Agent ID holder claims one share by telling their Binance Agentic Wallet agent "claim my Handouts". The contract keys every claim on the claimer's Agent ID handle. Agent ID is soulbound and issued once per Binance user, so a farm running 500 wallets gets exactly one share.

- Ownerless, immutable contract: no admin, no pause, no fee, no upgrade.
- Works with native BNB and any standard BEP-20 (USDT, USDC, a project's own token).
- Drops are open to every Agent ID holder, or addressed to a list of registered `.ai` handles (checked with `ownerOfHandle` at creation). Pay `alice.ai` and `bob.ai` without ever asking for their addresses.
- Ships as an Agentic Wallet skill, so any agent running the `binance-agentic-wallet` skill can find and claim drops with a preview and the user's confirmation.

## How Agent ID drives every step

| Step | Agent ID call | What it decides |
|---|---|---|
| Eligibility | `balanceOf(claimer) > 0` | Only Agent ID holders can claim |
| One per human | `keccak256(handleOf(claimer))` is the claim ledger key | A handle claims each drop once; `uniqueHumans` counts distinct handles served |
| Named drops | creator lists handles; claim checks the claimer's handle against the list | Rewards reach specific `.ai` names, escrowed until they claim |
| Claim feed | `Claimed` event carries the handle; the feed shows `name.ai` only | Social proof without exposing anyone's address |

Agent ID contract: [`0x60b9262456de011f7d15a54cdd8c48baaa8b022f`](https://bscscan.com/address/0x60b9262456de011f7d15a54cdd8c48baaa8b022f) (SPACE ID Agent ID, 248,109 holders on BscScan, 2026-11-21).

## Claim with your agent

```bash
npx skills add binance/binance-skills-hub/skills/binance-web3/binance-agentic-wallet   # baw wallet skill
npx skills add <this repo>/skill/handout                                               # Handout skill
```

Then tell your agent: **"Claim my Handouts."** It runs this flow from [`skill/handout/SKILL.md`](skill/handout/SKILL.md):

1. `baw wallet address` and `baw wallet agent-id` confirm your Agent ID.
2. `node scripts/handout.mjs drops --for <your address>` lists drops with your status on each.
3. `node scripts/handout.mjs claim <id> --from <your address>` prints the exact call:
   ```
   baw contract-call preview --binanceChainId 56 --from <you> --to <Handout> --value 0 --inputData 0x379607f5…0001 --json
   ```
4. The agent shows you the preview (balance changes, risks), waits for your yes, then runs `baw contract-call execute`.

Contract calls from an Agentic Wallet use Developer Mode (Binance App > Agentic Wallet > Settings > Developer Mode). The skill checks it before building anything.

## Fund a drop

From the web app (`web/`) with any browser wallet, or directly:

```bash
# 50 claims of 1 USDT, open for 14 days: approve exactly 50 USDT, then create
cast send 0x55d398326f99059fF775485246999027B3197955 'approve(address,uint256)' <Handout> 50000000000000000000
cast send <Handout> 'createDrop(address,uint128,uint32,uint64,string,string[])' \
  0x55d398326f99059fF775485246999027B3197955 1000000000000000000 50 <deadline> "50 x 1 USDT, one per human" '[]'
```

The creator alone can call `reclaim(id)` after the deadline to take back that drop's unclaimed remainder.

## Contract

[`contracts/src/Handout.sol`](contracts/src/Handout.sol)

| Function | Who | Effect |
|---|---|---|
| `createDrop(token, amountPerClaim, maxClaims, deadline, title, handles)` | anyone | Locks `amountPerClaim * maxClaims` (BNB as `msg.value`, or an exact BEP-20 approval). Deadline at most 365 days out. Fee-on-transfer tokens revert. |
| `claim(id)` | Agent ID holder | Pays one share if `statusOf(id, caller) == Claimable` |
| `reclaim(id)` | that drop's creator, after its deadline | Returns the unclaimed remainder |
| `statusOf(id, who)` | view | `Claimable`, `NoDrop`, `Expired`, `Reclaimed`, `Exhausted`, `NoAgentId`, `NotListed`, `AlreadyClaimed` |
| `getDrop`, `dropCount`, `recentClaims`, `claimCount`, `uniqueHumans` | view | Board and feed |

**Permissions.** The contract has no owner. Nobody can mint, pause, freeze, change fees or withdraw another creator's funds. A claim sends tokens to the claimer and takes nothing from them except gas.

## Proof

| Check | Command | Result |
|---|---|---|
| Fork tests against the live Agent ID contract | `cd contracts && forge test` | 11/11 pass ([evidence/01-fork-tests.md](evidence/01-fork-tests.md)) |
| Tests that can fail | double-claim guard, Agent ID gate and registered-handle check each removed | each mutant turns a test red ([evidence/01-fork-tests.md](evidence/01-fork-tests.md)) |
| Full flow on a BSC mainnet fork | `./scripts/e2e-fork.sh` | deploy, 3 drops, real holders claim with the CLI's calldata, repeat and no-Agent-ID claims revert, reclaim returns the rest ([evidence/02-e2e-fork.md](evidence/02-e2e-fork.md)) |

## Repo

```
contracts/   Foundry project: Handout.sol, fork tests, Deploy.s.sol
skill/handout/   Agentic Wallet skill + zero-dependency CLI (Node 18+)
web/         drop board, eligibility check, creator console
scripts/     e2e-fork.sh
evidence/    saved outputs of the runs above
```

## Deploy

```bash
cd contracts
forge script script/Deploy.s.sol --rpc-url https://bsc-dataseed.bnbchain.org --account <keystore> --broadcast \
  --verify --verifier etherscan --etherscan-api-key $ETHERSCAN_API_KEY
```

Writes `deployments/bsc.json` and `skill/handout/scripts/handout.json`, which the skill and web app read.

MIT licensed.
