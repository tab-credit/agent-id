import { useState } from 'react';
import { useLoad } from '../hooks.ts';
import { ago, fmtNum, fmtUsdt, hasAmount, KIND_LABEL } from '../lib.ts';
import { loadFeed } from '../data.ts';
import { CardSkeleton, Empty, ErrorBox, Rise } from '../ui.tsx';

const PAGE = 50;

export function Feed() {
  const [count, setCount] = useState(PAGE);
  const { data, error, loading, reload } = useLoad(() => loadFeed(count), [count]);

  return (
    <div className="grid gap-x-8 gap-y-12 py-16 md:grid-cols-12 md:py-24">
      <header className="md:col-span-5">
        <h1 className="text-[length:var(--text-head)]">Activity</h1>
        <p className="mt-8 max-w-[30ch]">
          Joins, borrows, settlements and write-offs from the Tab contract. Handles come from the public Agent ID registry; wallet addresses are never shown.
        </p>
        <p className="num mt-6 font-bold">{data ? `${fmtNum(data.total)} events on chain so far.` : ''}</p>
      </header>

      <div className="md:col-span-7">
        {error ? (
          <ErrorBox message={error} onRetry={reload} />
        ) : loading && !data ? (
          <CardSkeleton rows={8} />
        ) : data && data.events.length ? (
          <>
            <ol className="space-y-5">
              {data.events.map((e, i) => (
                <Rise as="li" key={`${e.time}-${e.handle}-${i}`} className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1">
                  <span className="[overflow-wrap:anywhere]">
                    <span className="text-[length:var(--text-lead)] font-extrabold leading-none tracking-[-0.04em]">{e.handle ? `${e.handle}.ai` : 'An Agent ID'}</span>{' '}
                    <span className={e.kind === 'RepaidOnTime' ? 'font-bold text-good' : ''}>{KIND_LABEL[e.kind]}</span>
                  </span>
                  <span className="num text-[length:var(--text-small)]">
                    {hasAmount(e.kind) && `${fmtUsdt(e.amount)} USDT, `}
                    {ago(e.time, data.now)}
                  </span>
                </Rise>
              ))}
            </ol>
            {data.events.length >= count && (
              <button className="btn btn-quiet mt-10" onClick={() => setCount((c) => c + PAGE)}>
                Show {PAGE} more
              </button>
            )}
          </>
        ) : (
          <Empty>No activity yet.</Empty>
        )}
      </div>
    </div>
  );
}
