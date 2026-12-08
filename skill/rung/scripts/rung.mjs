#!/usr/bin/env node
// Rung CLI: check an Agent ID's credit line, build the exact Binance Agentic Wallet commands to borrow
// and repay, read the pool and the feed. Zero dependencies; Node 18+ (the runtime the baw skills need).
// It reads the chain and prints commands. It never signs or sends anything.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { onTimeRate, verdict, adminMint, ADMIN_REGISTERED_TOPIC, SIGNER_CHANGED_TOPIC } from "./pilot.mjs";

const AGENT_ID = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f";
const BSC_USDT = "0x55d398326f99059ff775485246999027b3197955";
const DECIMALS = 18n;
const TERM_HOURS = 72;
const MIN_HOLD_HOURS = 24;
const MIN_BORROW = 10n ** 17n; // 0.1 USDT, Rung.MIN_BORROW
const SEL = {
  borrow: "0xc5ebeaec",
  repay: "0x402d8883",
  join: "0xb688a363",
  joinedOf: "0xad74349b",
  distinctHandles: "0xb063f721",
  statusOf: "0x97a5d5b5",
  lineOf: "0x82a4c7ff",
  loanOf: "0xdc550b1b",
  poolStats: "0xf540a21f",
  recentEvents: "0xefac67d4",
  nav: "0xc1590cd7",
  handleOf: "0xc50a1514",
  approve: "0x095ea7b3",
  owner: "0x8da5cb5b",
  pendingOwner: "0xe30c3978",
  signer: "0x238ac933",
};
const LOG_CHUNK = 5000; // public BSC RPCs cap eth_getLogs ranges
const STATUS = ["CanBorrow", "HasLoan", "Overdue", "Frozen", "NoAgentId", "PoolEmpty"];
const STATUS_TEXT = {
  CanBorrow: "you can borrow up to your line",
  HasLoan: "you have an open loan; repay it to raise your line",
  Overdue: "your loan is past its due time; repaying now clears the debt and freezes your name",
  Frozen: "this Agent ID is frozen after a late loan and cannot borrow again",
  NoAgentId: "this address holds no Agent ID; claim one in the Binance App (Wallet > Agent ID)",
  PoolEmpty: "the pool has no USDT to lend right now",
};
const KIND = ["borrowed", "repaid on time", "repaid late", "written off", "joined"];

function config() {
  const here = dirname(fileURLToPath(import.meta.url));
  // rung.json ships next to this script once deployed; the repo copy lives in deployments/.
  const file = [join(here, "rung.json"), join(here, "..", "..", "..", "deployments", "bsc.json")].find(existsSync);
  const dep = file ? JSON.parse(readFileSync(file, "utf8")) : {};
  const rung = process.env.RUNG_ADDRESS || dep.rung;
  const rpc = process.env.RUNG_RPC || dep.rpc || "https://bsc-dataseed.bnbchain.org";
  const deployBlock = Number(process.env.RUNG_DEPLOY_BLOCK || dep.deployBlock || 0) || null;
  if (!rung) fail("No Rung address: set RUNG_ADDRESS, or deploy (writes scripts/rung.json and deployments/bsc.json).");
  return { rung: rung.toLowerCase(), usdt: (process.env.RUNG_USDT || dep.usdt || BSC_USDT).toLowerCase(), rpc, chainId: dep.chainId || 56, deployBlock };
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
  return Buffer.from(hex.slice(start + 64, start + 64 + len * 2), "hex").toString("utf8");
}

async function rpc(url, method, params) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await res.json();
  if (j.error) throw new Error(`${method} failed: ${j.error.message}`);
  return j.result;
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

function fmt(amount) {
  const base = 10n ** DECIMALS;
  const frac = (amount % base).toString().padStart(Number(DECIMALS), "0").replace(/0+$/, "");
  return frac ? `${amount / base}.${frac}` : `${amount / base}`;
}

function toWei(text) {
  if (typeof text !== "string" || !/^\d+(\.\d{1,18})?$/.test(text)) fail(`Not a USDT amount: ${text}`);
  const [w, f = ""] = text.split(".");
  return BigInt(w) * 10n ** DECIMALS + BigInt(f.padEnd(Number(DECIMALS), "0"));
}

const when = (sec) => new Date(sec * 1000).toISOString().slice(0, 16) + "Z";
function left(sec, now) {
  const d = sec - now;
  if (d <= 0) return "past due";
  return `${Math.floor(d / 3600)}h ${Math.floor((d % 3600) / 60)}m left`;
}

async function statusOf(cfg, who) {
  return STATUS[Number(u(word(await call(cfg.rpc, cfg.rung, SEL.statusOf + padAddr(who)), 0)))];
}

async function loanOf(cfg, who) {
  const hex = await call(cfg.rpc, cfg.rung, SEL.loanOf + padAddr(who));
  return {
    line: u(word(hex, 0)),
    principal: u(word(hex, 1)),
    dueAt: Number(u(word(hex, 2))),
    onTimeRepays: Number(u(word(hex, 3))),
    frozen: u(word(hex, 4)) === 1n,
    writtenOff: u(word(hex, 5)) === 1n,
  };
}

async function stats(cfg) {
  const hex = await call(cfg.rpc, cfg.rung, SEL.poolStats);
  const k = ["cash", "outstanding", "totalBorrowed", "totalRepaidOnTime", "totalWrittenOff", "loans", "repaidOnTime", "borrowers", "frozenCount", "totalShares"];
  const raw = Object.fromEntries(k.map((name, i) => [name, u(word(hex, i))]));
  const nav = u(word(await call(cfg.rpc, cfg.rung, SEL.nav), 0));
  return { raw, nav };
}

async function handleOf(cfg, who) {
  const hex = await call(cfg.rpc, AGENT_ID, SEL.handleOf + padAddr(who));
  return decodeString(hex, Number(u(word(hex, 0))));
}

const one = async (cfg, data) => u(word(await call(cfg.rpc, cfg.rung, data), 0));

const cmdFor = (cfg, from, to, inputData) =>
  `baw contract-call preview --binanceChainId ${cfg.chainId} --from ${from} --to ${to} --value 0 --inputData ${inputData} --json`;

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

const USAGE = `rung <command>

  status --for <address>             your status, line and open loan
  join --from <address>              free first step (gas only): print the baw contract-call that joins Rung
  borrow <usdt> --from <address>     check you can borrow and print the baw contract-call to do it
  repay --from <address>             print the two baw contract-calls: exact USDT approve, then repay
  pool                               pool cash, loans out, borrowers, repaid on time
  feed [--limit N]                   latest activity by Agent ID handle
  pilot-report [--from-block N] [--log-rpc URL]  loans, on-time rate vs the 30% bar, write-offs, NAV, and handles the Agent ID owner key minted (AdminRegistered) or signer rotations since the Rung deploy block

  add --json to any command for machine-readable output
  env: RUNG_ADDRESS, RUNG_RPC override deployments/bsc.json`;

async function main() {
  const a = args(process.argv.slice(2));
  const [cmd, amountArg] = a._;
  const json = Boolean(a.json);
  const print = (obj, text) => process.stdout.write((json ? JSON.stringify(obj, null, 2) : text) + "\n");
  if (!cmd || cmd === "help" || a.help) return print({ usage: USAGE }, USAGE);
  const cfg = config();
  // chain time, not the machine clock: deadlines are block timestamps, and a lagging or forked RPC disagrees with the wall clock
  const now = cmd === "help" ? 0 : parseInt((await rpc(cfg.rpc, "eth_getBlockByNumber", ["latest", false])).timestamp, 16);

  if (cmd === "status") {
    if (typeof a.for !== "string") fail(USAGE);
    const status = await statusOf(cfg, a.for);
    const loan = await loanOf(cfg, a.for);
    const out = {
      rung: cfg.rung,
      address: a.for,
      status,
      reason: STATUS_TEXT[status],
      line: fmt(loan.line),
      onTimeRepays: loan.onTimeRepays,
      frozen: loan.frozen,
      openLoan: loan.principal > 0n ? { principal: fmt(loan.principal), dueAt: new Date(loan.dueAt * 1000).toISOString(), writtenOff: loan.writtenOff } : null,
    };
    const lines = [`${status}: ${STATUS_TEXT[status]}`];
    if (status !== "NoAgentId") lines.push(`line: ${out.line} USDT, repaid on time ${out.onTimeRepays}x`);
    if (out.openLoan) lines.push(`open loan: ${out.openLoan.principal} USDT due ${when(loan.dueAt)} (${left(loan.dueAt, now)})`);
    return print(out, lines.join("\n"));
  }

  if (cmd === "join") {
    if (typeof a.from !== "string") fail(USAGE);
    const status = await statusOf(cfg, a.from);
    const refuse = (reason) => {
      print({ address: a.from, status, reason }, `Cannot join: ${reason}`);
      process.exit(2);
    };
    if (status === "NoAgentId" || status === "Frozen") refuse(`${status} (${STATUS_TEXT[status]})`);
    if ((await one(cfg, SEL.joinedOf + padAddr(a.from))) === 1n) refuse("this Agent ID has already joined Rung");
    const handle = await handleOf(cfg, a.from);
    const distinctHandles = Number(await one(cfg, SEL.distinctHandles));
    const preview = cmdFor(cfg, a.from, cfg.rung, SEL.join);
    return print(
      { address: a.from, agentId: `${handle}.ai`, cost: "gas only: no funds move and no debt is created", distinctHandles, to: cfg.rung, value: "0", inputData: SEL.join, preview },
      `${handle}.ai can join Rung. Gas only: no funds move, no debt, your line stays as it is. ${distinctHandles} Agent IDs on Rung so far.\nPreview it (shows the parsed tx and risks, nothing is sent):\n  ${preview}\nThen, after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json`
    );
  }

  if (cmd === "borrow") {
    if (amountArg === undefined || typeof a.from !== "string") fail(USAGE);
    const amount = toWei(amountArg);
    const status = await statusOf(cfg, a.from);
    const loan = await loanOf(cfg, a.from);
    const { raw } = await stats(cfg);
    const refuse = (reason) => {
      print({ address: a.from, status, line: fmt(loan.line), reason }, `Cannot borrow: ${reason}`);
      process.exit(2);
    };
    if (status !== "CanBorrow") refuse(`${status} (${STATUS_TEXT[status]})`);
    if (amount < MIN_BORROW || amount > loan.line) refuse(`amount must be between ${fmt(MIN_BORROW)} and your line of ${fmt(loan.line)} USDT`);
    if (amount > raw.cash) refuse(`the pool holds ${fmt(raw.cash)} USDT, less than ${amountArg}`);
    const handle = await handleOf(cfg, a.from);
    const inputData = SEL.borrow + pad(amount);
    const dueAt = now + TERM_HOURS * 3600;
    const preview = cmdFor(cfg, a.from, cfg.rung, inputData);
    const terms = {
      amount: `${fmt(amount)} USDT`,
      fee: "none",
      dueInHours: TERM_HOURS,
      dueAtApprox: new Date(dueAt * 1000).toISOString(),
      onTime: amount === loan.line
        ? "hold the loan at least a day, repay the full line on time, and your line doubles (1, 2, 4 USDT)"
        : `repay by the due time and your line stays at ${fmt(loan.line)} USDT: only a full-line loan held a day and repaid on time doubles it`,
      late: "repay after the due time and your Agent ID is frozen for good: no more loans",
    };
    return print(
      { address: a.from, agentId: `${handle}.ai`, status, line: fmt(loan.line), terms, to: cfg.rung, value: "0", inputData, preview },
      `${handle}.ai can borrow ${terms.amount} (line ${fmt(loan.line)} USDT). No fee.\nDue in ${TERM_HOURS} hours (about ${when(dueAt)}). ${terms.onTime[0].toUpperCase() + terms.onTime.slice(1)}. Repay late and this Agent ID is frozen for good.\nPreview it (shows the parsed tx and risks, nothing is sent):\n  ${preview}\nThen, after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json`
    );
  }

  if (cmd === "repay") {
    if (typeof a.from !== "string") fail(USAGE);
    const loan = await loanOf(cfg, a.from);
    if (loan.principal === 0n) {
      print({ address: a.from, reason: "no open loan" }, "Nothing to repay: no open loan on this Agent ID.");
      process.exit(2);
    }
    const handle = await handleOf(cfg, a.from);
    const onTime = now <= loan.dueAt;
    const holdUntil = loan.dueAt - (TERM_HOURS - MIN_HOLD_HOURS) * 3600;
    const approveData = SEL.approve + padAddr(cfg.rung) + pad(loan.principal);
    const repayData = SEL.repay;
    const steps = [
      { step: 1, name: "approve", to: cfg.usdt, value: "0", inputData: approveData, note: `approve exactly ${fmt(loan.principal)} USDT to Rung, nothing more`, preview: cmdFor(cfg, a.from, cfg.usdt, approveData) },
      { step: 2, name: "repay", to: cfg.rung, value: "0", inputData: repayData, note: "pulls exactly the principal", preview: cmdFor(cfg, a.from, cfg.rung, repayData) },
    ];
    const effect = loan.writtenOff
      ? "this loan was already written off: repaying returns the USDT to the pool; the Agent ID stays frozen"
      : onTime
        ? loan.principal === loan.line && now < holdUntil
          ? `too early to climb: repaying now closes the loan and your line stays at ${fmt(loan.line)} USDT; hold it until ${when(holdUntil)} (a day after the borrow) and it doubles`
          : loan.principal === loan.line
          ? `on time: your line doubles to ${fmt(loan.line * 2n > 4n * 10n ** DECIMALS ? 4n * 10n ** DECIMALS : loan.line * 2n)} USDT`
          : `on time: your line stays at ${fmt(loan.line)} USDT (only repaying your full line, held a day, doubles it)`
        : "past due: repaying clears the debt and this Agent ID stays frozen for good";
    return print(
      { address: a.from, agentId: `${handle}.ai`, principal: fmt(loan.principal), dueAt: new Date(loan.dueAt * 1000).toISOString(), onTime, effect, steps },
      `${handle}.ai owes ${fmt(loan.principal)} USDT, due ${when(loan.dueAt)} (${left(loan.dueAt, now)}). ${effect}.\nTwo calls, in order. Preview, confirm and execute step 1 before previewing step 2.\n1. approve exactly ${fmt(loan.principal)} USDT:\n  ${steps[0].preview}\n2. repay:\n  ${steps[1].preview}\nEach: after you confirm, run: baw contract-call execute --requestId <requestId from preview> --json`
    );
  }

  if (cmd === "pool") {
    const { raw, nav } = await stats(cfg);
    const out = {
      rung: cfg.rung,
      cash: fmt(raw.cash),
      outstanding: fmt(raw.outstanding),
      nav: fmt(nav),
      totalBorrowed: fmt(raw.totalBorrowed),
      totalRepaidOnTime: fmt(raw.totalRepaidOnTime),
      loans: Number(raw.loans),
      repaidOnTime: Number(raw.repaidOnTime),
      borrowers: Number(raw.borrowers),
      frozenCount: Number(raw.frozenCount),
      writtenOff: fmt(raw.totalWrittenOff),
      distinctHandles: Number(await one(cfg, SEL.distinctHandles)),
    };
    return print(
      out,
      `pool ${out.nav} USDT: ${out.cash} on hand, ${out.outstanding} out in loans\n${out.distinctHandles} Agent IDs on Rung, ${out.borrowers} Agent ID borrowers, ${out.loans} loans, ${out.repaidOnTime} repaid on time (${out.totalRepaidOnTime} USDT), ${out.frozenCount} frozen`
    );
  }

  if (cmd === "feed") {
    const limit = Number(a.limit || 20);
    const hex = await call(cfg.rpc, cfg.rung, SEL.recentEvents + pad(limit));
    const len = Number(u(word(hex, 1)));
    const events = [];
    for (let i = 0; i < len; i++) {
      const who = addr(word(hex, 2 + i * 4));
      events.push({
        agentId: `${await handleOf(cfg, who)}.ai`,
        kind: KIND[Number(u(word(hex, 3 + i * 4)))],
        amount: fmt(u(word(hex, 4 + i * 4))),
        time: new Date(Number(u(word(hex, 5 + i * 4))) * 1000).toISOString(),
      });
    }
    return print({ events }, events.map((e) => `${e.time}  ${e.agentId} ${e.kind}${e.kind === "joined" ? "" : ` ${e.amount} USDT`}`).join("\n") || "No activity yet.");
  }

  if (cmd === "pilot-report") {
    const { raw, nav } = await stats(cfg);
    const fromBlock = Number(a["from-block"]) || (cfg.deployBlock && cfg.deployBlock + 1);
    if (!fromBlock) fail("pilot-report needs the Rung deploy block: set deployBlock in rung.json or RUNG_DEPLOY_BLOCK (scans from the block after it), or pass --from-block N.");
    const logRpc = typeof a["log-rpc"] === "string" ? a["log-rpc"] : cfg.rpc;
    const head = parseInt(await rpc(cfg.rpc, "eth_blockNumber", []), 16);
    const [owner, pendingOwner, signer] = await Promise.all(
      [SEL.owner, SEL.pendingOwner, SEL.signer].map(async (sel) => addr(word(await call(cfg.rpc, AGENT_ID, sel), 0)))
    );
    const adminMinted = [];
    let signerChanges = 0;
    for (let from = fromBlock; from <= head; from += LOG_CHUNK) {
      const logs = await rpc(logRpc, "eth_getLogs", [{ address: AGENT_ID, topics: [[ADMIN_REGISTERED_TOPIC, SIGNER_CHANGED_TOPIC]], fromBlock: "0x" + from.toString(16), toBlock: "0x" + Math.min(from + LOG_CHUNK - 1, head).toString(16) }]);
      for (const log of logs) {
        if (log.topics[0] === SIGNER_CHANGED_TOPIC) { signerChanges++; continue; }
        const m = adminMint(log);
        adminMinted.push({ block: m.block, address: m.address, agentId: `${m.handle}.ai`, rungStatus: await statusOf(cfg, m.address) });
      }
    }
    const rate = onTimeRate(raw.repaidOnTime, raw.loans);
    const out = {
      rung: cfg.rung,
      head,
      loansIssued: Number(raw.loans),
      totalBorrowed: fmt(raw.totalBorrowed),
      repaidOnTime: Number(raw.repaidOnTime),
      onTimeRatePercent: rate.percent,
      barPercent: 30,
      meetsBar: rate.meetsBar,
      writtenOffCount: Number(raw.frozenCount),
      writtenOffUsdt: fmt(raw.totalWrittenOff),
      nav: fmt(nav),
      outstanding: fmt(raw.outstanding),
      ownerKey: owner,
      signerKey: signer,
      pendingOwner,
      scannedSinceBlock: fromBlock,
      adminMinted,
      signerChanges,
    };
    const lines = [
      `pilot report: Rung ${cfg.rung} at block ${head}`,
      `loans issued: ${out.loansIssued} (${out.totalBorrowed} USDT borrowed, ${out.outstanding} USDT still open)`,
      `on-time repay rate: ${rate.percent === null ? "n/a" : rate.percent + "%"} (${out.repaidOnTime} of ${out.loansIssued}) against the ${out.barPercent}% bar: ${verdict(rate)}`,
      `written off: ${out.writtenOffCount} (${out.writtenOffUsdt} USDT)`,
      `NAV: ${out.nav} USDT`,
      `Agent ID owner key ${owner} (signer ${signer}, pending owner ${pendingOwner}); since block ${fromBlock}: ${adminMinted.length} owner-minted handles (adminRegister), ${signerChanges} signer changes`,
      ...adminMinted.map((m) => `  block ${m.block} ${m.agentId} -> ${m.address} (Rung status ${m.rungStatus})`),
    ];
    return print(out, lines.join("\n"));
  }

  fail(USAGE);
}

main().catch((e) => fail(e.message));
