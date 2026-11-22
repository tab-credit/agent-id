import { useLoad } from '../hooks.ts';
import { ago, fmtNum, fmtUsdt } from '../lib.ts';
import { loadFeed } from '../data.ts';
import { CardSkeleton, Empty, ErrorBox } from '../ui.tsx';
import { useState } from 'react';

const PAGE = 50;
const KIND: Record<string, string> = {
  Borrowed: 'borrowed',
  RepaidOnTime: 'repaid on time',
  RepaidLate: 'repaid late',
  WrittenOff: 'written off',
};

export function Feed() {
  const [count, setCount] = useState(PAGE);
  const { data, error, loading, reload } = useLoad(() => loadFeed(count), [count]);

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-12">
      <header>
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] md:text-5xl">Activity</h1>
        <p className="mt-2 text-soft">
          Borrows, repayments and write-offs from the Rung contract. Handles come from the public Agent ID registry; wallet addresses are never shown.
        </p>
      </header>

      {error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : loading && !data ? (
        <CardSkeleton rows={8} />
      ) : data && data.events.length ? (
        <>
          <ol className="slip divide-y divide-rule">
            {data.events.map((e, i) => (
              <li key={`${e.time}-${e.handle}-${i}`} className="flex items-baseline justify-between gap-4 px-5 py-3">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="font-semibold">{e.handle ? `${e.handle}.ai` : 'an Agent ID'}</span>{' '}
                  <span className={e.kind === 'RepaidOnTime' ? 'font-semibold text-good' : 'text-soft'}>{KIND[e.kind] ?? e.kind.toLowerCase()}</span>
                </span>
                <span className="num shrink-0 text-sm text-soft">
                  {e.kind !== 'WrittenOff' && `${fmtUsdt(e.amount)} USDT · `}
                  {ago(e.time, data.now)}
                </span>
              </li>
            ))}
          </ol>
          {data.events.length >= count && (
            <button className="btn btn-ghost" onClick={() => setCount((c) => c + PAGE)}>
              Show {PAGE} more
            </button>
          )}
        </>
      ) : (
        <Empty>No activity yet.</Empty>
      )}

      <p className="text-sm text-soft">
        {data ? `${fmtNum(data.total)} events on chain so far.` : ''}
      </p>
    </div>
  );
}
