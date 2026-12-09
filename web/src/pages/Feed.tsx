import { useState } from 'react';
import { useLoad } from '../hooks.ts';
import { fmtNum } from '../lib.ts';
import { loadFeed } from '../data.ts';
import { ActivityRows, CardSkeleton, ErrorBox } from '../ui.tsx';

const PAGE = 50;

export function Feed() {
  const [count, setCount] = useState(PAGE);
  const { data, error, loading, reload } = useLoad(() => loadFeed(count), [count]);

  return (
    <div className="space-y-6 py-6 md:py-8">
      <header>
        <h1 className="text-xl">Activity</h1>
        <p className="mt-1 text-sm text-mute">
          Joins, borrows, settlements and write-offs from the Tab contract. Handles come from the public Agent ID registry; wallet addresses are never shown.
          {data && <> {fmtNum(data.total)} events on chain so far.</>}
        </p>
      </header>
      {error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : loading && !data ? (
        <CardSkeleton rows={8} />
      ) : data ? (
        <section className="panel overflow-hidden" aria-label="All activity">
          <ActivityRows items={data.events} now={data.now} />
          {data.events.length >= count && (
            <div className="border-t border-line p-4">
              <button className="btn btn-ghost" onClick={() => setCount((c) => c + PAGE)}>
                Show {PAGE} more
              </button>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
