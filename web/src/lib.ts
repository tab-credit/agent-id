import { decodeErrorResult, isAddress, parseUnits, type Hex } from 'viem';
import { rungAbi } from './abi.ts';

// Mirrors Rung.Status order in contracts/src/Rung.sol.
export const STATUS = ['CanBorrow', 'HasLoan', 'Overdue', 'Frozen', 'NoAgentId', 'PoolEmpty'] as const;
export type StatusName = (typeof STATUS)[number];

export const STATUS_LABEL: Record<StatusName, string> = {
  CanBorrow: 'Can open a tab',
  HasLoan: 'Tab open',
  Overdue: 'Overdue',
  Frozen: 'Frozen',
  NoAgentId: 'No Agent ID',
  PoolEmpty: 'Pool empty',
};

export const STATUS_TEXT: Record<StatusName, string> = {
  CanBorrow: 'This Agent ID can open a tab now. Borrow your full line, hold it at least a day, settle it on time and your tab doubles.',
  HasLoan: 'A tab is open on this Agent ID. Settle the full line on time after holding it a day to double it.',
  Overdue: 'The tab is past its deadline. Settle it now to clear the debt; the Agent ID is frozen either way.',
  Frozen: 'This Agent ID is frozen for good. A tab that is never settled on time stays on the board and freezes the handle permanently.',
  NoAgentId: 'This address holds no Agent ID. Claim one in the Binance App under Wallet, then Agent ID.',
  PoolEmpty: 'The pool has no USDT on hand. Back the pool to reopen lending.',
};

// Mirrors Rung.Activity order.
export const KIND = ['Borrowed', 'RepaidOnTime', 'RepaidLate', 'WrittenOff', 'Joined'] as const;
export type KindName = (typeof KIND)[number];

export const KIND_LABEL: Record<KindName, string> = {
  Borrowed: 'borrowed',
  RepaidOnTime: 'repaid on time',
  RepaidLate: 'repaid late',
  WrittenOff: 'written off',
  Joined: 'joined',
};

export const ACTION: Record<KindName, { label: string; tone: 'good' | 'accent' | 'bad' | 'warn' | 'mute' }> = {
  Borrowed: { label: 'Opened', tone: 'accent' },
  RepaidOnTime: { label: 'Settled', tone: 'good' },
  RepaidLate: { label: 'Settled late', tone: 'warn' },
  WrittenOff: { label: 'Written off', tone: 'bad' },
  Joined: { label: 'Joined', tone: 'mute' },
};

/** Joins and write-offs read without an amount. */
export const hasAmount = (kind: KindName) => kind !== 'WrittenOff' && kind !== 'Joined';

export const JOIN_GOAL = 30;
export const joinPrompt = 'Use the tab skill to join Tab on BNB Chain with my Agentic Wallet';

// Mirrors Rung.TERM (72 hours) and Rung.MIN_HOLD (24 hours) in contracts/src/Rung.sol.
export const TERM_SECONDS = 72 * 3600;
export const MIN_HOLD_SECONDS = 24 * 3600;

/** The repayment window that climbs the ladder: borrowedAt (= dueAt - TERM) + MIN_HOLD, through dueAt. */
export const climbWindow = (dueAt: number) => ({
  after: dueAt - TERM_SECONDS + MIN_HOLD_SECONDS,
  before: dueAt,
});

export const LINE_CAP = 4n * 10n ** 18n;
export const nextLine = (line: bigint) => (line * 2n > LINE_CAP ? LINE_CAP : line * 2n);

export const RUNGS = [
  { units: 1n * 10n ** 18n, label: '1 USDT', note: 'first line, every Agent ID starts here', step: 'First line' },
  { units: 2n * 10n ** 18n, label: '2 USDT', note: 'one full line held a day, repaid on time', step: 'One on-time settle' },
  { units: 4n * 10n ** 18n, label: '4 USDT', note: 'two on-time climbs', step: 'Two on-time settles' },
] as const;

export const CLIMB_RULE = 'Hold a day, settle the full line on time, and your tab doubles';

export const isAddr = (s: string): s is `0x${string}` => isAddress(s, { strict: false });
export const shortAddr = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;

/** USDT on BSC has 18 decimals; Rung uses 18-decimal wei everywhere. */
export const fmtUsdt = (v: bigint) => {
  const neg = v < 0n;
  const q = (neg ? -v : v) / 10n ** 14n;
  const whole = q / 10_000n;
  const frac = q % 10_000n;
  const f = frac === 0n ? '' : `.${frac.toString().padStart(4, '0').replace(/0+$/, '')}`;
  return `${neg ? '-' : ''}${whole.toString()}${f}`;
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

const dateTimeFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
export function fmtDateTime(ts: number): string {
  return dateTimeFmt.format(ts * 1000);
}

export function ago(time: number, now: number): string {
  const s = Math.max(0, now - time);
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** The prompt a user hands to their agent so the tab skill runs the borrow flow. */
export const borrowPrompt = (address: string) =>
  `Use the tab skill to open my tab on BNB Chain for wallet ${address}`;

export const repayPrompt = (address: string) =>
  `Use the tab skill to settle my tab on BNB Chain for wallet ${address}`;

/** CLI commands from the tab skill, shown for users who run it by hand. */
export const tabCommand = (cmd: string) => `node skill/tab/scripts/tab.mjs ${cmd}`;

/** Walks a viem error chain for a Rung custom error. */
export function rungRevert(e: unknown): { errorName: string; args?: readonly unknown[] } | undefined {
  let cur: unknown = e;
  for (let i = 0; i < 8 && cur && typeof cur === 'object'; i++) {
    const err = cur as { errorName?: string; args?: unknown[]; data?: unknown; cause?: unknown };
    if (err.errorName) return { errorName: err.errorName, args: err.args };
    if (typeof err.data === 'string' && err.data.startsWith('0x') && err.data.length >= 10) {
      try {
        return decodeErrorResult({ abi: rungAbi, data: err.data as Hex });
      } catch {
        /* not a Rung revert payload */
      }
    }
    cur = err.cause;
  }
  return undefined;
}

/** The unlock timestamp from a Locked(uint256) revert. */
export function lockedUntilFromError(e: unknown): bigint | undefined {
  const r = rungRevert(e);
  return r?.errorName === 'Locked' && typeof r.args?.[0] === 'bigint' ? r.args[0] : undefined;
}

const JOIN_ERRORS: Record<string, string> = {
  NoAgentId: 'This wallet holds no Agent ID. If your Agent ID lives in your Agentic Wallet, ask your agent to join.',
  AlreadyJoined: 'This Agent ID has already joined Tab.',
  HandleFrozen: 'This Agent ID is frozen after a late loan and cannot join.',
};
export const joinErrorText = (e: unknown): string | undefined => JOIN_ERRORS[rungRevert(e)?.errorName ?? ''];

export const lockedMessage = (until: bigint) =>
  `Withdrawals open at ${fmtDateTime(Number(until))}. Backer shares stay locked for 72 hours after each fund.`;
