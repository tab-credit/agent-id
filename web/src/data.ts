import { erc20Abi, agentIdAbi, rungAbi } from './abi.ts';
import { client, type Address } from './chain.ts';
import { AGENT_ID, RUNG } from './config.ts';
import { KIND, STATUS, type KindName, type StatusName } from './lib.ts';

export type Loan = {
  line: bigint;
  principal: bigint;
  dueAt: number;
  onTimeRepays: number;
  frozen: boolean;
  writtenOff: boolean;
};

export type FeedItem = { handle: string; kind: KindName; amount: bigint; time: number };

export type Pool = {
  cash: bigint;
  outstanding: bigint;
  totalBorrowed: bigint;
  totalRepaidOnTime: bigint;
  totalWrittenOff: bigint;
  loans: number;
  repaidOnTime: number;
  borrowers: number;
  frozenCount: number;
  totalShares: bigint;
  nav: bigint;
  feed: FeedItem[];
  now: number;
};

export type CheckResult = {
  address: Address;
  handle: string;
  status: StatusName;
  statusIdx: number;
  loan: Loan;
  cash: bigint;
};

export type BackState = {
  usdt: Address;
  symbol: string;
  decimals: number;
  nav: bigint;
  cash: bigint;
  totalShares: bigint;
  shares: bigint;
  value: bigint;
  balance: bigint;
  allowance: bigint;
  sharePrice: bigint | undefined;
};

function rung(): Address {
  if (!RUNG) throw new Error('No Rung contract is configured for this build.');
  return RUNG;
}

const handleCache = new Map<string, Promise<string>>();
function handleOf(addr: Address): Promise<string> {
  const key = addr.toLowerCase();
  let p = handleCache.get(key);
  if (!p) {
    p = client
      .readContract({ address: AGENT_ID, abi: agentIdAbi, functionName: 'handleOf', args: [addr] })
      .catch(() => '');
    p.catch(() => handleCache.delete(key));
    handleCache.set(key, p);
  }
  return p;
}

async function readHandles(addrs: Address[]): Promise<Map<string, string>> {
  const uniq = [...new Set(addrs.map((a) => a.toLowerCase()))] as Address[];
  const names = await Promise.all(uniq.map((a) => handleOf(a)));
  return new Map(uniq.map((a, i) => [a.toLowerCase(), names[i]]));
}

export async function readFeed(limit: number): Promise<FeedItem[]> {
  const events = await client.readContract({
    address: rung(),
    abi: rungAbi,
    functionName: 'recentEvents',
    args: [BigInt(limit)],
  });
  const handles = await readHandles(events.map((e) => e.who));
  return events.map((e) => ({
    handle: handles.get(e.who.toLowerCase()) ?? '',
    kind: KIND[e.kind] ?? 'Borrowed',
    amount: e.amount,
    time: Number(e.time),
  }));
}

export type FeedPage = { events: FeedItem[]; now: number; total: number };

export async function loadFeed(limit: number): Promise<FeedPage> {
  const [events, total, head] = await Promise.all([
    readFeed(limit),
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'eventCount' }).then(Number).catch(() => 0),
    client.getBlock(),
  ]);
  return { events, now: Number(head.timestamp), total };
}

export async function loadPool(feedLimit = 8): Promise<Pool> {
  const [stats, nav, feed, head] = await Promise.all([
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'poolStats' }),
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'nav' }),
    readFeed(feedLimit),
    client.getBlock(),
  ]);
  return {
    cash: stats.cash,
    outstanding: stats.outstanding,
    totalBorrowed: stats.totalBorrowed,
    totalRepaidOnTime: stats.totalRepaidOnTime,
    totalWrittenOff: stats.totalWrittenOff,
    loans: Number(stats.loans),
    repaidOnTime: Number(stats.repaidOnTime),
    borrowers: Number(stats.borrowers),
    frozenCount: Number(stats.frozenCount),
    totalShares: stats.totalShares,
    nav,
    feed,
    now: Number(head.timestamp),
  };
}

export async function loadCheck(addr: Address): Promise<CheckResult> {
  const [statusIdx, loan, handle, cash] = await Promise.all([
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'statusOf', args: [addr] }),
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'loanOf', args: [addr] }),
    handleOf(addr),
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'cash' }),
  ]);
  return {
    address: addr,
    handle,
    status: STATUS[statusIdx] ?? 'PoolEmpty',
    statusIdx: Number(statusIdx),
    loan: {
      line: loan.line,
      principal: loan.principal,
      dueAt: Number(loan.dueAt),
      onTimeRepays: Number(loan.onTimeRepays),
      frozen: loan.frozen,
      writtenOff: loan.writtenOff,
    },
    cash,
  };
}

let usdtCache: Promise<Address> | undefined;
export function usdtAddress(): Promise<Address> {
  usdtCache ??= client.readContract({ address: rung(), abi: rungAbi, functionName: 'usdt' });
  usdtCache.catch(() => (usdtCache = undefined));
  return usdtCache;
}

const metaCache = new Map<string, Promise<{ symbol: string; decimals: number }>>();
function tokenMeta(token: Address) {
  const key = token.toLowerCase();
  let p = metaCache.get(key);
  if (!p) {
    p = Promise.all([
      client.readContract({ address: token, abi: erc20Abi, functionName: 'symbol' }),
      client.readContract({ address: token, abi: erc20Abi, functionName: 'decimals' }),
    ]).then(([symbol, decimals]) => ({ symbol, decimals }));
    p.catch(() => metaCache.delete(key));
    metaCache.set(key, p);
  }
  return p;
}

export async function loadBack(account: Address): Promise<BackState> {
  const usdt = await usdtAddress();
  const [meta, nav, cash, totalShares, shares, value, balance, allowance] = await Promise.all([
    tokenMeta(usdt),
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'nav' }),
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'cash' }),
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'totalShares' }),
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'shares', args: [account] }),
    client.readContract({ address: rung(), abi: rungAbi, functionName: 'valueOf', args: [account] }),
    client.readContract({ address: usdt, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
    client.readContract({ address: usdt, abi: erc20Abi, functionName: 'allowance', args: [account, rung()] }),
  ]);
  return {
    usdt,
    symbol: meta.symbol,
    decimals: meta.decimals,
    nav,
    cash,
    totalShares,
    shares,
    value,
    balance,
    allowance,
    sharePrice: totalShares > 0n ? (nav * 10n ** 18n) / totalShares : undefined,
  };
}
