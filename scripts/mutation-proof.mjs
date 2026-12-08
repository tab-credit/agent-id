#!/usr/bin/env node
// Mutation proof for contracts/src/Rung.sol: each guard is removed in turn, the fork suite must turn red,
// then the source is restored and the suite must be green. Writes evidence/01-fork-tests.md.
// Usage: node scripts/mutation-proof.mjs   (needs forge and the BSC fork RPC the tests use)
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "contracts/src/Rung.sol");
const original = readFileSync(src, "utf8");
const env = { ...process.env, FOUNDRY_DISABLE_NIGHTLY_WARNING: "1" };

const MUTANTS = [
  ["Agent ID gate removed from statusOf", "        if (agentId.balanceOf(who) == 0) return Status.NoAgentId;\n", ""],
  ["frozen check removed from statusOf", "        if (b.frozen) return Status.Frozen;\n", ""],
  ["on-time check removed from repay", "bool onTime = block.timestamp <= b.dueAt;", "bool onTime = true;"],
  ["line cap removed", "b.line = doubled > MAX_LINE ? MAX_LINE : doubled;", "b.line = doubled;"],
  ["writeOff allowed before the due time", "        if (block.timestamp <= b.dueAt) revert NotOverdue();\n", ""],
  ["pool value read from raw token balance (donation inflation)", "        v = cash;\n", "        v = usdt.balanceOf(address(this));\n"],
  ["line climbs on any on-time repay, not only a repaid full line (dust climb)", "            if (p == b.line && block.timestamp >= b.dueAt - TERM + MIN_HOLD) {", "            if (block.timestamp >= b.dueAt - TERM + MIN_HOLD) {"],
  ["MIN_HOLD check removed: a repay in the borrow block climbs (same-block climb on borrowed funds)", " && block.timestamp >= b.dueAt - TERM + MIN_HOLD) {", ") {"],
  ["NAV counts every open loan, past-due buckets never leave (stale NAV)", "        for (uint256 i = 1; i <= TERM / 1 hours; ++i) v += _dueBucket[h + i];\n", "        v += totalOutstanding;\n"],
  ["NAV counts the current hour's bucket again (a loan past dueAt stays in NAV for up to an hour)", "for (uint256 i = 1; i <= TERM / 1 hours; ++i) v += _dueBucket[h + i];", "for (uint256 i; i <= TERM / 1 hours; ++i) v += _dueBucket[h + i];"],
  ["repay leaves the loan in its due bucket (NAV double count)", "            totalOutstanding -= p;\n            _dueBucket[b.dueAt / 1 hours] -= p;\n", "            totalOutstanding -= p;\n"],
  ["minimum borrow removed", "amount < MIN_BORROW || amount > b.line", "amount == 0 || amount > b.line"],
  ["backer withdraw lock removed (JIT sandwich)", "        if (block.timestamp < lockedUntil[msg.sender]) revert Locked(lockedUntil[msg.sender]);\n", ""],
  ["zero-value withdraw allowed (orphan NAV)", "(totalShares + 1);\n        if (amount == 0) revert BadAmount();\n", "(totalShares + 1);\n"],
  ["join: Agent ID gate removed", "        if (agentId.balanceOf(msg.sender) == 0) revert NoAgentId();\n", ""],
  ["join: frozen handle allowed to join", "        if (b.frozen) revert HandleFrozen();\n", ""],
  ["join: second join allowed", "        if (_joined[h]) revert AlreadyJoined();\n", ""],
  ["join: a handle that already borrowed is counted again", "if (b.line == 0) distinctHandles += 1;", "distinctHandles += 1;"],
  ["borrow: a handle that joined is counted again", "if (!_joined[h]) distinctHandles += 1;", "distinctHandles += 1;"],
  ["borrow: a first borrow without a join is not counted", "            if (!_joined[h]) distinctHandles += 1;\n", ""],
];

function forge() {
  const r = spawnSync("forge", ["test"], { cwd: join(root, "contracts"), env, encoding: "utf8", maxBuffer: 64 << 20 });
  const out = (r.stdout || "") + (r.stderr || "");
  return { code: r.status, out, failed: [...new Set([...out.matchAll(/\[FAIL[^\]]*\] (\w+)\(\)/g)].map((m) => m[1]))], suite: (out.match(/Ran \d+ test suites.*: (\d+ tests passed, \d+ failed)/) || ["", ""])[1] };
}

const head = spawnSync("cast", ["block-number", "--rpc-url", process.env.BSC_RPC_URL || "https://bsc-mainnet.public.blastapi.io"], { encoding: "utf8" }).stdout.trim();
const rows = [];
let green;
try {
  for (const [name, from, to] of MUTANTS) {
    if (original.split(from).length !== 2) throw new Error("mutant anchor must match exactly once: " + name);
    writeFileSync(src, original.replace(from, () => to));
    const r = forge();
    if (r.code === 0) throw new Error("mutant survived (suite stayed green): " + name);
    rows.push({ name, failed: r.failed, suite: r.suite });
    console.log("RED  ", name, "->", r.failed.join(", "));
  }
} finally {
  writeFileSync(src, original);
}
green = forge();
if (green.code !== 0) throw new Error("restored source is not green\n" + green.out);
console.log("GREEN restored:", green.suite);

const md = [
  "# Fork tests against the live Agent ID contract",
  "",
  `Command: \`cd contracts && forge test\` (Rung.fork.t.sol plus the review regression suite RungReview.fork.t.sol). Forks BNB Chain mainnet via \`${process.env.BSC_RPC_URL || "https://bsc-mainnet.public.blastapi.io"}\` (head block ${head} at run time, ${new Date().toISOString().slice(0, 10)}). Holders are real Agent ID addresses impersonated on the fork; USDT is the real BSC USDT contract. Reproduce with \`node scripts/mutation-proof.mjs\`.`,
  "",
  "## Green",
  "",
  "```",
  green.out.split("\n").filter((l) => /^\[PASS\]|^Ran |^Suite result|tests passed/.test(l)).join("\n"),
  "```",
  "",
  "## The tests can fail",
  "",
  "Each guard was removed in turn and the suite run. The original source was then restored and re-ran green (above).",
  "",
  "| Mutant | Suite | Tests that turned red |",
  "|---|---|---|",
  ...rows.map((r) => `| ${r.name} | ${r.suite} | ${r.failed.join(", ")} |`),
  "",
].join("\n");
writeFileSync(join(root, "evidence/01-fork-tests.md"), md);
console.log("wrote evidence/01-fork-tests.md");
