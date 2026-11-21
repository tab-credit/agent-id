#!/usr/bin/env node
// Handout CLI: list drops, check Agent ID eligibility, and print the exact Binance Agentic Wallet
// command that claims one. Zero dependencies; Node 18+ (the same runtime the baw skills need).
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AGENT_ID = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f";
const NATIVE = "0x0000000000000000000000000000000000000000";
const SEL = {
  dropCount: "0x66c14e0a",
  getDrop: "0x6787d449",
  statusOf: "0x57cf5a31",
  claim: "0x379607f5",
  recentClaims: "0x5662e017",
  uniqueHumans: "0x52aa8179",
  claimCount: "0x8da4d3c9",
  handleOf: "0xc50a1514",
  balanceOf: "0x70a08231",
  symbol: "0x95d89b41",
  decimals: "0x313ce567",
};
const STATUS = ["Claimable", "NoDrop", "Expired", "Reclaimed", "Exhausted", "NoAgentId", "NotListed", "AlreadyClaimed"];
const STATUS_TEXT = {
  Claimable: "you can claim this drop",
  NoDrop: "no drop with this id",
  Expired: "the drop's deadline has passed",
  Reclaimed: "the creator already took back the remainder",
  Exhausted: "every share has been claimed",
  NoAgentId: "this address holds no Agent ID; claim one in the Binance App (Wallet > Agent ID)",
  NotListed: "this drop is addressed to a list of handles and yours is not on it",
  AlreadyClaimed: "your Agent ID already claimed this drop",
};

function config() {
  const here = dirname(fileURLToPath(import.meta.url));
  // handout.json ships next to this script once deployed; the repo copy lives in deployments/.
  const file = [join(here, "handout.json"), join(here, "..", "..", "..", "deployments", "bsc.json")].find(existsSync);
  const dep = file ? JSON.parse(readFileSync(file, "utf8")) : {};
  const handout = process.env.HANDOUT_ADDRESS || dep.handout;
  const rpc = process.env.HANDOUT_RPC || dep.rpc || "https://bsc-dataseed.bnbchain.org";
  if (!handout) fail("No Handout address: set HANDOUT_ADDRESS, or deploy (writes scripts/handout.json and deployments/bsc.json).");
  return { handout: handout.toLowerCase(), rpc, chainId: dep.chainId || 56 };
}

function fail(msg, code = 1) {
  process.stderr.write(msg + "\n");
  process.exit(code);
}

const word = (hex, i) => hex.slice(2 + i * 64, 2 + (i + 1) * 64);
const u = (w) => BigInt("0x" + w);
const addr = (w) => "0x" + w.slice(24);
const pad = (v) => BigInt(v).toString(16).padStart(64, "0");
const padAddr = (a) => {
  if (!/^0x[0-9a-fA-F]{40}$/.test(a)) fail(`Not an address: ${a}`);
  return a.slice(2).toLowerCase().padStart(64, "0");
};

function decodeString(hex, offsetBytes) {
  const start = 2 + offsetBytes * 2;
  const len = Number(BigInt("0x" + hex.slice(start, start + 64)));
  const body = hex.slice(start + 64, start + 64 + len * 2);
  return Buffer.from(body, "hex").toString("utf8");
}

async function call(rpc, to, data) {
  const res = await fetch(rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] }),
  });
  const j = await res.json();
  if (j.error) throw new Error(`eth_call ${to} failed: ${j.error.message}`);
  return j.result;
}

async function tokenMeta(rpc, token, cache) {
  if (token === NATIVE) return { symbol: "BNB", decimals: 18 };
  if (cache[token]) return cache[token];
  const [s, d] = await Promise.all([call(rpc, token, SEL.symbol), call(rpc, token, SEL.decimals)]);
  return (cache[token] = { symbol: decodeString(s, Number(u(word(s, 0)))), decimals: Number(u(word(d, 0))) });
}

function fmt(amount, decimals) {
  const base = 10n ** BigInt(decimals);
  const whole = amount / base;
  const frac = (amount % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}

async function getDrop(cfg, id, cache) {
  const hex = await call(cfg.rpc, cfg.handout, SEL.getDrop + pad(id));
  const t = hex.slice(66); // skip "0x" and the outer tuple offset word
  const w = (i) => word("0x" + t, i);
  const d = {
    id,
    creator: addr(w(0)),
    deadline: Number(u(w(1))),
    maxClaims: Number(u(w(2))),
    claimed: Number(u(w(3))),
    token: addr(w(4)),
    handleList: u(w(5)) === 1n,
    reclaimed: u(w(6)) === 1n,
    amountPerClaim: u(w(7)),
    title: decodeString("0x" + t, Number(u(w(8)))),
  };
  const meta = await tokenMeta(cfg.rpc, d.token, cache);
  return { ...d, symbol: meta.symbol, amount: fmt(d.amountPerClaim, meta.decimals), amountPerClaim: d.amountPerClaim.toString() };
}

async function statusOf(cfg, id, who) {
  const hex = await call(cfg.rpc, cfg.handout, SEL.statusOf + pad(id) + padAddr(who));
  return STATUS[Number(u(word(hex, 0)))];
}

async function handleOf(cfg, who) {
  const hex = await call(cfg.rpc, AGENT_ID, SEL.handleOf + padAddr(who));
  return decodeString(hex, Number(u(word(hex, 0))));
}

function claimCommand(cfg, id, from) {
  const inputData = SEL.claim + pad(id);
  return {
    to: cfg.handout,
    value: "0",
    inputData,
    preview: `baw contract-call preview --binanceChainId ${cfg.chainId} --from ${from} --to ${cfg.handout} --value 0 --inputData ${inputData} --json`,
  };
}

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const k = argv[i].slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) out[k] = true;
      else out[k] = argv[++i];
    } else out._.push(argv[i]);
  }
  return out;
}

const USAGE = `handout <command>

  drops [--for <address>] [--all]   open drops; with --for, your status on each
  claim <dropId> --from <address>   check eligibility and print the baw contract-call to claim
  status <dropId> --for <address>   why an address can or cannot claim
  feed [--limit N]                  latest claims by Agent ID handle
  stats                             drops, claims and unique humans served

  add --json to any command for machine-readable output
  env: HANDOUT_ADDRESS, HANDOUT_RPC override deployments/bsc.json`;

async function main() {
  const a = args(process.argv.slice(2));
  const [cmd, idArg] = a._;
  const json = Boolean(a.json);
  const print = (obj, text) => process.stdout.write((json ? JSON.stringify(obj, null, 2) : text) + "\n");
  if (!cmd || cmd === "help" || a.help) return print({ usage: USAGE }, USAGE);
  const cfg = config();
  const cache = {};

  if (cmd === "drops") {
    const n = Number(u(word(await call(cfg.rpc, cfg.handout, SEL.dropCount), 0)));
    const now = Math.floor(Date.now() / 1000);
    const drops = [];
    for (let id = n - 1; id >= 0; id--) {
      const d = await getDrop(cfg, id, cache);
      const open = !d.reclaimed && d.deadline >= now && d.claimed < d.maxClaims;
      if (!open && !a.all) continue;
      if (typeof a.for === "string") d.yourStatus = await statusOf(cfg, id, a.for);
      drops.push(d);
    }
    const lines = drops.map(
      (d) =>
        `#${d.id}  ${d.amount} ${d.symbol} each  ${d.claimed}/${d.maxClaims} claimed  until ${new Date(d.deadline * 1000).toISOString().slice(0, 16)}Z  ${d.handleList ? "[named handles] " : ""}${d.title}` +
        (d.yourStatus ? `\n     you: ${d.yourStatus} (${STATUS_TEXT[d.yourStatus]})` : "")
    );
    return print({ handout: cfg.handout, drops }, lines.length ? lines.join("\n") : "No open drops.");
  }

  if (cmd === "status" || cmd === "claim") {
    const who = cmd === "claim" ? a.from : a.for;
    if (idArg === undefined || typeof who !== "string") fail(USAGE);
    const id = BigInt(idArg);
    const status = await statusOf(cfg, id, who);
    const base = { dropId: id.toString(), address: who, status, reason: STATUS_TEXT[status] };
    if (cmd === "status" || status !== "Claimable") {
      print(base, `Drop #${id}: ${status} (${STATUS_TEXT[status]})`);
      if (cmd === "claim") process.exit(2);
      return;
    }
    const d = await getDrop(cfg, id, cache);
    const handle = await handleOf(cfg, who);
    const c = claimCommand(cfg, id, who);
    return print(
      { ...base, agentId: `${handle}.ai`, payout: `${d.amount} ${d.symbol}`, title: d.title, ...c },
      `${handle}.ai can claim ${d.amount} ${d.symbol} from drop #${id} "${d.title}".\nPreview it (shows the parsed tx and risks, nothing is sent):\n  ${c.preview}\nThen, after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json`
    );
  }

  if (cmd === "feed") {
    const limit = Number(a.limit || 20);
    const hex = await call(cfg.rpc, cfg.handout, SEL.recentClaims + pad(limit));
    const len = Number(u(word(hex, 1)));
    const claims = [];
    for (let i = 0; i < len; i++) {
      const claimer = addr(word(hex, 2 + i * 3));
      claims.push({
        agentId: `${await handleOf(cfg, claimer)}.ai`,
        dropId: Number(u(word(hex, 3 + i * 3))),
        time: new Date(Number(u(word(hex, 4 + i * 3))) * 1000).toISOString(),
      });
    }
    return print({ claims }, claims.map((c) => `${c.time}  ${c.agentId} claimed drop #${c.dropId}`).join("\n") || "No claims yet.");
  }

  if (cmd === "stats") {
    const [dc, cc, uh] = await Promise.all(
      [SEL.dropCount, SEL.claimCount, SEL.uniqueHumans].map((s) => call(cfg.rpc, cfg.handout, s))
    );
    const s = { handout: cfg.handout, drops: Number(u(word(dc, 0))), claims: Number(u(word(cc, 0))), uniqueHumans: Number(u(word(uh, 0))) };
    return print(s, `${s.drops} drops, ${s.claims} claims, ${s.uniqueHumans} unique Agent ID holders served`);
  }

  fail(USAGE);
}

main().catch((e) => fail(e.message));
