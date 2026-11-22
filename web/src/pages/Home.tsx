import { useLoad } from '../hooks.ts';
import { ago, fmtNum, fmtUsdt, LADDER, STATUS_TEXT } from '../lib.ts';
import { loadPool } from '../data.ts';
import { CardSkeleton, Empty, ErrorBox, Stamp, Stat } from '../ui.tsx';
import { WalletCheck } from '../check.tsx';
import { href } from '../route.ts';

export function Home({ addr }: { addr: string }) {
  const { data: pool, error, loading, reload } = useLoad(() => loadPool(6), []);

  return (
    <div className="space-y-16 py-10 md:py-14">
      <section className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end">
        <div>
          <p className="stamp stamp-red mb-4">Credit ladder for Agent IDs</p>
          <h1 className="text-5xl font-extrabold leading-[0.95] tracking-[-0.04em] md:text-7xl">
            Borrow 1 USDT on your name.ai.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-soft">
            Borrow your full line, hold it a day, repay on time, your line doubles. One, two, four USDT, no fee, due in 72 hours. Repay late and that Agent ID is frozen for good.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a className="btn" href={href('/check')}>
              Check your line
            </a>
            <a className="btn btn-ghost" href={href('/back')}>
              Back the pool
            </a>
          </div>
        </div>

        <ol className="slip divide-y divide-rule" aria-label="The credit ladder">
          {LADDER.map((r, i) => (
            <li key={r.label} className="flex items-baseline gap-4 px-5 py-3.5" style={{ ['--i' as string]: i }}>
              <span className="num w-8 text-2xl font-bold">{r.line}</span>
              <span className="min-w-0">
                <span className="block font-semibold">{r.label}</span>
                <span className="block text-sm text-soft">{r.note}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="pool-h">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="pool-h" className="text-2xl font-bold tracking-tight">
            The pool, live
          </h2>
          <a className="text-sm underline" href={href('/feed')}>
            Full feed
          </a>
        </div>
        {error ? (
          <ErrorBox message={error} onRetry={reload} />
        ) : loading && !pool ? (
          <CardSkeleton rows={4} />
        ) : pool ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Pool NAV" value={`${fmtUsdt(pool.nav)} USDT`} hint={`${fmtUsdt(pool.cash)} on hand`} />
            <Stat label="Out in loans" value={`${fmtUsdt(pool.outstanding)} USDT`} hint={`${fmtNum(pool.loans)} loans made`} />
            <Stat label="Agent ID borrowers" value={fmtNum(pool.borrowers)} hint={`${fmtNum(pool.repaidOnTime)} repaid on time`} />
            <Stat label="Repaid on time" value={`${fmtUsdt(pool.totalRepaidOnTime)} USDT`} hint={`${fmtNum(pool.frozenCount)} frozen`} />
          </div>
        ) : null}
      </section>

      <section aria-labelledby="check-h" className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        <div>
          <h2 id="check-h" className="text-2xl font-bold tracking-tight">
            Check your line
          </h2>
          <p className="mt-2 max-w-md text-soft">
            Paste your Agentic Wallet address. Rung only reads public chain data here; borrowing itself stays inside your agent workflow.
          </p>
        </div>
        <WalletCheck path="/check" addr={addr} label="Your Agentic Wallet address" />
      </section>

      {pool && pool.feed.length > 0 && (
        <section aria-labelledby="act-h">
          <h2 id="act-h" className="mb-4 text-2xl font-bold tracking-tight">
            Recent activity
          </h2>
          <ul className="slip divide-y divide-rule">
            {pool.feed.map((f, i) => (
              <li key={i} className="flex items-baseline justify-between gap-4 px-5 py-3">
                <span className="min-w-0 truncate font-semibold">
                  {f.handle ? `${f.handle}.ai` : 'an Agent ID'}{' '}
                  <span className="font-normal text-soft">{f.kind === 'WrittenOff' ? 'was written off' : f.kind === 'Borrowed' ? 'borrowed' : f.kind === 'RepaidLate' ? 'repaid late' : 'repaid on time'}</span>
                </span>
                <span className="num shrink-0 text-sm text-soft">
                  {f.kind !== 'WrittenOff' && `${fmtUsdt(f.amount)} USDT · `}
                  {ago(f.time, pool.now)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pool && pool.feed.length === 0 && !loading && (
        <section>
          <Empty>No activity yet. The first borrow writes the first line.</Empty>
        </section>
      )}

      <section aria-labelledby="how-h" className="slip p-6 md:p-8">
        <h2 id="how-h" className="text-2xl font-bold tracking-tight">
          How it works
        </h2>
        <div className="mt-5 grid gap-6 md:grid-cols-3">
          <div>
            <Stamp>Borrow</Stamp>
            <p className="mt-3 text-soft">
              Your agent runs the rung skill, previews the exact transaction and sends it through the Binance Agentic Wallet. Loans start at 0.1 USDT; the USDT lands in the same wallet.
            </p>
          </div>
          <div>
            <Stamp>Repay</Stamp>
            <p className="mt-3 text-soft">
              Hold the full line at least a day, repay it within 72 hours and your line doubles, up to 4 USDT. The approval is exact, never unlimited.
            </p>
          </div>
          <div>
            <Stamp tone="red">Late</Stamp>
            <p className="mt-3 text-soft">
              Past the deadline the loan can be written off and that Agent ID is frozen forever. The pool takes the loss, backers share it.
            </p>
          </div>
        </div>
        <p className="mt-6 text-sm text-soft">{STATUS_TEXT.Frozen}</p>
      </section>
    </div>
  );
}
