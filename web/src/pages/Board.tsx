import { useMemo, useState } from 'react';
import { WalletCheck } from '../check.tsx';
import { loadBoard, loadStatuses } from '../data.ts';
import { useLoad } from '../hooks.ts';
import { ago, dropState, fmtAmount, isAddr, shortAddr } from '../lib.ts';
import { href } from '../route.ts';
import { Empty, ErrorBox, Ticket, TicketSkeleton } from '../ui.tsx';

export function Board({ addr }: { addr: string }) {
  const board = useLoad(loadBoard, []);
  const valid = isAddr(addr);
  const ids = board.data?.drops.map((d) => d.id) ?? [];
  const statuses = useLoad(() => loadStatuses(ids, addr as `0x${string}`), [ids.join(','), addr], valid && ids.length > 0);
  const [tab, setTab] = useState<'open' | 'ended'>('open');

  const { open, ended } = useMemo(() => {
    const now = board.data?.now ?? 0;
    const rank = (id: number) => (statuses.data?.[id] === 'Claimable' ? 0 : 1);
    const all = board.data?.drops ?? [];
    return {
      open: all.filter((d) => dropState(d, now) === 'open').sort((a, b) => rank(a.id) - rank(b.id) || b.id - a.id),
      ended: all.filter((d) => dropState(d, now) !== 'open'),
    };
  }, [board.data, statuses.data]);
  const list = tab === 'open' ? open : ended;

  return (
    <>
      <section className="pt-12 md:pt-20">
        <h1 className="max-w-[24ch] text-[clamp(2.1rem,4.9vw,4.25rem)] leading-[0.98] font-extrabold tracking-[-0.035em] text-balance">
          Token drops that pay each human once, claimed by your agent.
        </h1>
        <div className="mt-8 grid items-start gap-8 md:mt-12 lg:grid-cols-[1fr_1.1fr]">
          <div className="space-y-5">
            <p className="max-w-[42ch] text-xl text-soft">One Agent ID is one Binance user, so the contract pays one share per person.</p>
            <div className="flex flex-wrap gap-3">
              <a href={href('/create')} className="btn btn-ghost no-underline">
                Fund a drop
              </a>
            </div>
          </div>
          <WalletCheck path="/" addr={addr} />
        </div>
      </section>

      <section aria-label="Totals" className="mt-12 border-y-2 border-dashed border-rule py-3">
        {board.data ? (
          <p className="num flex flex-wrap gap-x-6 gap-y-1 text-base">
            <span>
              <b className="font-semibold">{board.data.dropCount}</b> {board.data.dropCount === 1 ? 'drop' : 'drops'} funded
            </span>
            <span>
              <b className="font-semibold">{board.data.claimCount}</b> {board.data.claimCount === 1 ? 'claim' : 'claims'} paid
            </span>
            <span>
              <b className="font-semibold">{board.data.humans}</b> unique {board.data.humans === 1 ? 'human' : 'humans'} served
            </span>
          </p>
        ) : (
          <p className="num h-6 text-soft">{board.error ? 'Totals unavailable' : 'Reading the chain...'}</p>
        )}
      </section>

      <div className="mt-12 grid items-start gap-12 lg:grid-cols-[1fr_21rem]">
        <section aria-labelledby="drops-h">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="drops-h" className="text-3xl font-bold tracking-[-0.02em]">
              Drops
            </h2>
            <div role="tablist" aria-label="Drop filter" className="flex gap-1">
              {(['open', 'ended'] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  type="button"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className="rounded-[4px] px-3 py-2 font-semibold hover:bg-sunk aria-selected:bg-ink aria-selected:text-slip"
                >
                  {t === 'open' ? 'Open' : 'Ended'} <span className="num text-sm opacity-70">{t === 'open' ? open.length : ended.length}</span>
                </button>
              ))}
            </div>
          </div>
          {valid && (
            <p className="hint mt-2" aria-live="polite">
              Status for <span className="num">{shortAddr(addr)}</span>
              {statuses.loading ? ' loading...' : ''}
              {statuses.error ? ' could not be read.' : ''}
            </p>
          )}
          <div className="mt-6 space-y-5">
            {board.error && !board.data && <ErrorBox message={`Could not read the chain. ${board.error}`} onRetry={board.reload} />}
            {board.loading && !board.data && [0, 1, 2].map((i) => <TicketSkeleton key={i} />)}
            {board.data && list.length === 0 && (
              <Empty title={tab === 'open' ? 'No open drops right now.' : 'No ended drops yet.'}>
                {tab === 'open' && (
                  <>
                    Projects lock tokens here and every Agent ID holder takes one share.{' '}
                    <a href={href('/create')} className="font-semibold text-ink underline">
                      Fund the first one
                    </a>
                    .
                  </>
                )}
              </Empty>
            )}
            {board.data &&
              list.map((d, i) => (
                <Ticket key={d.id} drop={d} now={board.data!.now} index={i} status={valid ? statuses.data?.[d.id] : undefined} />
              ))}
          </div>
        </section>

        <aside aria-labelledby="feed-h">
          <h2 id="feed-h" className="text-3xl font-bold tracking-[-0.02em]">
            Claim feed
          </h2>
          <p className="hint">Handles only. Addresses are never shown.</p>
          <ul className="mt-6 space-y-3">
            {board.loading && !board.data && [0, 1, 2].map((i) => <li key={i} className="slip h-16 animate-pulse" aria-hidden="true" />)}
            {board.data?.feed.length === 0 && (
              <li>
                <Empty title="No claims yet.">The first claim lands here under the claimer's .ai name.</Empty>
              </li>
            )}
            {board.data?.feed.map((f, i) => (
              <li key={`${f.dropId}-${f.time}-${i}`} className="slip tear settle px-4 py-3" style={{ '--i': i } as React.CSSProperties}>
                <p className="num font-semibold break-all">{f.handle ? `${f.handle}.ai` : 'an Agent ID holder'}</p>
                <p className="num text-sm text-soft">
                  {f.amount !== undefined && f.decimals !== undefined ? `took ${fmtAmount(f.amount, f.decimals)} ${f.symbol}` : 'claimed'} from{' '}
                  <a className="underline" href={href(`/drop/${f.dropId}`)}>
                    #{f.dropId}
                  </a>{' '}
                  · {ago(f.time, board.data!.now)}
                </p>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </>
  );
}
