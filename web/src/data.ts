import { erc20Abi, agentIdAbi, handoutAbi } from './abi.ts';
import { client, type Address } from './chain.ts';
import { AGENT_ID, HANDOUT, NATIVE } from './config.ts';
import { STATUS, type StatusName } from './lib.ts';

export type Drop = {
  id: number;
  creator: Address;
  deadline: number;
  maxClaims: number;
  claimed: number;
  token: Address;
  handleList: boolean;
  reclaimed: boolean;
  amountPerClaim: bigint;
  title: string;
  symbol: string;
  decimals: number;
};

export type FeedItem = { handle: string; dropId: number; time: number; amount?: bigint; symbol?: string; decimals?: number };

export type Board = {
  drops: Drop[];
  dropCount: number;
  claimCount: number;
  humans: number;
  feed: FeedItem[];
  now: number;
  block: bigint;
};

// ponytail: the board reads the newest 200 drops in one multicall; add paging when a deployment passes that.
const MAX_DROPS = 200;

function handout(): Address {
  if (!HANDOUT) throw new Error('No Handout contract is configured for this build.');
  return HANDOUT;
}

const metaCache = new Map<string, Promise<{ symbol: string; decimals: number }>>();
export function tokenMeta(token: Address) {
  if (token === NATIVE) return Promise.resolve({ symbol: 'BNB', decimals: 18 });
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

async function readDrops(ids: number[]): Promise<Drop[]> {
  const raw = await Promise.all(
    ids.map((id) => client.readContract({ address: handout(), abi: handoutAbi, functionName: 'getDrop', args: [BigInt(id)] })),
  );
  const tokens = [...new Set(raw.map((d) => d.token))];
  const metas = new Map(await Promise.all(tokens.map(async (t) => [t, await tokenMeta(t).catch(() => ({ symbol: 'TOKEN', decimals: 18 }))] as const)));
  return raw.map((d, i) => ({ id: ids[i], ...d, deadline: Number(d.deadline), symbol: metas.get(d.token)!.symbol, decimals: metas.get(d.token)!.decimals }));
}

export const readDrop = async (id: number) => (await readDrops([id]))[0];

export async function readHandles(addrs: Address[]): Promise<Map<Address, string>> {
  const uniq = [...new Set(addrs)];
  const names = await Promise.all(
    uniq.map((a) => client.readContract({ address: AGENT_ID, abi: agentIdAbi, functionName: 'handleOf', args: [a] }).catch(() => '')),
  );
  return new Map(uniq.map((a, i) => [a, names[i]]));
}

/** Claim feed: handles only. The claimer's address is read to resolve the handle and then discarded. */
export async function readFeed(limit: number, known: Drop[]): Promise<FeedItem[]> {
  const claims = await client.readContract({ address: handout(), abi: handoutAbi, functionName: 'recentClaims', args: [BigInt(limit)] });
  const handles = await readHandles(claims.map((c) => c.claimer));
  const byId = new Map(known.map((d) => [d.id, d]));
  return claims.map((c) => {
    const d = byId.get(c.dropId);
    return { handle: handles.get(c.claimer) ?? '', dropId: c.dropId, time: Number(c.time), amount: d?.amountPerClaim, symbol: d?.symbol, decimals: d?.decimals };
  });
}

export async function loadBoard(): Promise<Board> {
  const [count, claimCount, humans, head] = await Promise.all([
    client.readContract({ address: handout(), abi: handoutAbi, functionName: 'dropCount' }),
    client.readContract({ address: handout(), abi: handoutAbi, functionName: 'claimCount' }),
    client.readContract({ address: handout(), abi: handoutAbi, functionName: 'uniqueHumans' }),
    client.getBlock(),
  ]);
  const n = Number(count);
  const ids = Array.from({ length: Math.min(n, MAX_DROPS) }, (_, i) => n - 1 - i);
  const drops = await readDrops(ids);
  const feed = await readFeed(12, drops);
  return { drops, dropCount: n, claimCount: Number(claimCount), humans: Number(humans), feed, now: Number(head.timestamp), block: head.number };
}

export async function loadStatuses(ids: number[], who: Address): Promise<Record<number, StatusName>> {
  const res = await Promise.all(
    ids.map((id) => client.readContract({ address: handout(), abi: handoutAbi, functionName: 'statusOf', args: [BigInt(id), who] })),
  );
  return Object.fromEntries(ids.map((id, i) => [id, STATUS[res[i]]]));
}

export async function loadDropPage(id: number) {
  const [count, head] = await Promise.all([
    client.readContract({ address: handout(), abi: handoutAbi, functionName: 'dropCount' }),
    client.getBlock(),
  ]);
  if (id >= Number(count)) return { drop: undefined, feed: [] as FeedItem[], now: Number(head.timestamp) };
  const drop = await readDrop(id);
  const all = await readFeed(200, [drop]);
  return { drop, feed: all.filter((f) => f.dropId === id), now: Number(head.timestamp) };
}

export async function isValidHandles(handles: string[]): Promise<boolean[]> {
  return Promise.all(
    handles.map((h) => client.readContract({ address: AGENT_ID, abi: agentIdAbi, functionName: 'isValidHandle', args: [h] }).catch(() => false)),
  );
}

export async function readToken(token: Address, owner?: Address) {
  const meta = await tokenMeta(token);
  const balance = owner
    ? await client.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [owner] })
    : undefined;
  return { ...meta, balance };
}
