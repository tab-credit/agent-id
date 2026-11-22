import { formatUnits, isAddress, parseUnits } from 'viem';

// Mirrors Rung.Status order in contracts/src/Rung.sol.
export const STATUS = ['CanBorrow', 'HasLoan', 'Overdue', 'Frozen', 'NoAgentId', 'PoolEmpty'] as const;
export type StatusName = (typeof STATUS)[number];

export const STATUS_LABEL: Record<StatusName, string> = {
  CanBorrow: 'Can borrow',
  HasLoan: 'Loan open',
  Overdue: 'Overdue',
  Frozen: 'Frozen',
  NoAgentId: 'No Agent ID',
  PoolEmpty: 'Pool empty',
};

export const STATUS_TEXT: Record<StatusName, string> = {
  CanBorrow: 'This Agent ID can borrow now. Repay on time and the line doubles.',
  HasLoan: 'A loan is open on this Agent ID. Repay it before the deadline.',
  Overdue: 'The loan is past its deadline. Repay now to clear the debt; the Agent ID is frozen either way.',
  Frozen: 'This Agent ID is frozen for good. A late repayment freezes the handle permanently.',
  NoAgentId: 'This address holds no Agent ID. Claim one in the Binance App under Wallet, then Agent ID.',
  PoolEmpty: 'The pool has no USDT on hand. Back the pool to reopen lending.',
};

// Mirrors Rung.Activity order.
export const KIND = ['Borrowed', 'RepaidOnTime', 'RepaidLate', 'WrittenOff'] as const;
export type KindName = (typeof KIND)[number];

export const KIND_LABEL: Record<KindName, string> = {
  Borrowed: 'borrowed',
  RepaidOnTime: 'repaid on time',
  RepaidLate: 'repaid late',
  WrittenOff: 'written off',
};

export const LINE_CAP = 4n * 10n ** 18n;
export const nextLine = (line: bigint) => (line * 2n > LINE_CAP ? LINE_CAP : line * 2n);

export const LADDER = [
  { line: '1', label: 'first line', note: 'every Agent ID starts here' },
  { line: '2', label: 'second rung', note: 'one on-time repayment' },
  { line: '4', label: 'top rung', note: 'two on-time repayments' },
  { line: 'x', label: 'frozen', note: 'one late repayment ends it' },
] as const;

export const isAddr = (s: string): s is `0x${string}` => isAddress(s, { strict: false });
export const shortAddr = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;

/** USDT on BSC has 18 decimals; Rung uses 18-decimal wei everywhere. */
export const fmtUsdt = (v: bigint) => {
  const s = formatUnits(v, 18);
  if (!s.includes('.')) return s;
  return s.replace(/\.?0+$/, '') || '0';
};

export const fmtNum = (n: number | bigint) => Number(n).toLocaleString('en-US');

/** Decimal string to base units, or undefined when it is not a positive number that fits the token's decimals. */
export function parseAmount(s: string, decimals: number): bigint | undefined {
  const t = s.trim();
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return undefined;
  const [, frac = ''] = t.split('.');
  if (frac.length > decimals) return undefined;
  const v = parseUnits(t.endsWith('.') ? t.slice(0, -1) : t, decimals);
  return v > 0n ? v : undefined;
}

export function timeLeft(dueAt: number, now: number): string {
  const s = dueAt - now;
  if (s <= 0) return 'past due';
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d >= 1) return `${d}d ${h}h left`;
  if (h >= 1) return `${h}h ${m}m left`;
  return `${Math.max(1, m)}m left`;
}

export function ago(time: number, now: number): string {
  const s = Math.max(0, now - time);
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** The prompt a user hands to their agent so the rung skill runs the borrow flow. */
export const borrowPrompt = (address: string) =>
  `Use the rung skill to check my credit line and borrow USDT on BNB Chain for wallet ${address}`;

export const repayPrompt = (address: string) =>
  `Use the rung skill to repay my Rung loan on BNB Chain for wallet ${address}`;

/** CLI commands from the rung skill, shown for users who run it by hand. */
export const rungCommand = (cmd: string) => `node skill/rung/scripts/rung.mjs ${cmd}`;
