import { encodeFunctionData, formatUnits, isAddress, parseUnits } from 'viem';
import { handoutAbi } from './abi.ts';

export const STATUS = ['Claimable', 'NoDrop', 'Expired', 'Reclaimed', 'Exhausted', 'NoAgentId', 'NotListed', 'AlreadyClaimed'] as const;
export type StatusName = (typeof STATUS)[number];

export const STATUS_LABEL: Record<StatusName, string> = {
  Claimable: 'Claimable',
  NoDrop: 'No such drop',
  Expired: 'Expired',
  Reclaimed: 'Closed',
  Exhausted: 'Exhausted',
  NoAgentId: 'No Agent ID',
  NotListed: 'Not listed',
  AlreadyClaimed: 'Already claimed',
};

export const STATUS_TEXT: Record<StatusName, string> = {
  Claimable: 'Your Agent ID can claim this drop.',
  NoDrop: 'There is no drop with this number.',
  Expired: 'The deadline has passed.',
  Reclaimed: 'The creator took back the unclaimed rest.',
  Exhausted: 'Every share has been claimed.',
  NoAgentId: 'This address holds no Agent ID. Get one in the Binance App under Wallet, then Agent ID.',
  NotListed: 'This drop is addressed to specific handles and yours is not one of them.',
  AlreadyClaimed: 'Your Agent ID already claimed this drop. One share per person.',
};

export type DropLike = { deadline: number; maxClaims: number; claimed: number; reclaimed: boolean };
export type DropState = 'open' | 'exhausted' | 'expired' | 'closed';

/** Mirrors the contract's order in statusOf: reclaimed, then deadline, then exhausted. */
export function dropState(d: DropLike, now: number): DropState {
  if (d.reclaimed) return 'closed';
  if (now > d.deadline) return 'expired';
  if (d.claimed >= d.maxClaims) return 'exhausted';
  return 'open';
}

export const isAddr = (s: string): s is `0x${string}` => isAddress(s, { strict: false });
export const shortAddr = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;

export const claimPrompt = (id: number) => `Use the handout skill to claim Handout drop #${id}`;

export function claimCommand(o: { chainId: number; from: string; to: string; id: number }) {
  const inputData = encodeFunctionData({ abi: handoutAbi, functionName: 'claim', args: [BigInt(o.id)] });
  return `baw contract-call preview --binanceChainId ${o.chainId} --from ${o.from} --to ${o.to} --value 0 --inputData ${inputData} --json`;
}

/** Split pasted handles on whitespace, commas and semicolons; drop the .ai suffix; lowercase; report repeats. */
export function parseHandles(text: string): { handles: string[]; duplicates: string[] } {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const raw of text.split(/[\s,;]+/)) {
    const h = raw.trim().toLowerCase().replace(/\.ai$/, '');
    if (!h) continue;
    if (seen.has(h)) duplicates.push(h);
    else seen.add(h);
  }
  return { handles: [...seen], duplicates };
}

export const fmtAmount = (v: bigint, decimals: number) => formatUnits(v, decimals);

/** Decimal string to base units, or undefined when it is not a positive number that fits the token's decimals. */
export function parseAmount(s: string, decimals: number): bigint | undefined {
  const t = s.trim();
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return undefined;
  const [, frac = ''] = t.split('.');
  if (frac.length > decimals) return undefined;
  const v = parseUnits(t.endsWith('.') ? t.slice(0, -1) : t, decimals);
  return v > 0n ? v : undefined;
}

/** End of the picked day in the browser's time zone, as unix seconds. */
export function deadlineFromDate(date: string): number | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return undefined;
  const t = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59).getTime();
  return Number.isNaN(t) ? undefined : Math.floor(t / 1000);
}

export const fmtDate = (unix: number, withYear = false) =>
  new Date(unix * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) });

export function timeLeft(deadline: number, now: number): string {
  const s = deadline - now;
  if (s <= 0) return 'ended';
  const d = Math.floor(s / 86400);
  if (d >= 1) return `${d}d left`;
  const h = Math.floor(s / 3600);
  if (h >= 1) return `${h}h left`;
  return `${Math.max(1, Math.floor(s / 60))}m left`;
}

export function ago(time: number, now: number): string {
  const s = Math.max(0, now - time);
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function dropSummary(o: { total: string; symbol: string; claims: number; per: string; until: string; named: boolean }) {
  const holders = o.claims === 1 ? 'holder' : 'holders';
  const who = o.named ? `${o.claims} named Agent ID ${holders} can each` : `${o.claims} different Agent ID ${holders} can each`;
  return `You lock ${o.total} ${o.symbol}. ${who} claim ${o.per} ${o.symbol} until ${o.until}. Whatever is unclaimed returns to you after the deadline, only by calling reclaim.`;
}
