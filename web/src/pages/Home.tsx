import { useLoad } from '../hooks.ts';
import { ago, CLIMB_RULE, fmtNum, fmtUsdt, hasAmount, KIND_LABEL, RUNGS, STATUS_TEXT } from '../lib.ts';
import { Join } from '../join.tsx';
import { loadPool, type RungHandles } from '../data.ts';
import { CardSkeleton, Empty, ErrorBox, Stamp, Stat } from '../ui.tsx';
import { WalletCheck } from '../check.tsx';
import { href } from '../route.ts';

function Ladder({ rungs, loading }: { rungs: RungHandles[]; loading: boolean }) {
  return (
    <section className="slip p-5 md:p-6" aria-label="The credit ladder">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold tracking-tight">The ladder</h2>
        <span className="text-sm text-soft">1, 2, 4 USDT</span>
      </div>
      <ol className="mt-5 grid grid-cols-3 gap-3">
        {RUNGS.map((r, i) => {
          const handles = rungs[i]?.handles ?? [];
          return (
            <li key={r.units} className="slip-in flex min-w-0 flex-col overflow-hidden" style={{ ['--i' as string]: i }}>
              <div className="flex h-32 items-end sm:h-44" aria-hidden="true">
                <div className={`w-full rounded-t-[4px] ${handles.length ? 'bg-good' : 'border border-ink'}`} style={{ height: `${r.height}%` }} />
              </div>
              <div className="flex flex-1 flex-col px-3 pb-3 pt-2">
                <span className="num text-lg font-bold">{r.label}</span>
                <span className="mt-0.5 text-xs leading-snug text-soft">{r.note}</span>
                <div className="mt-auto flex min-h-6 flex-wrap gap-1 pt-2">
                  {loading ? null : handles.length ? (
                    <>
                      {handles.slice(0, 4).map((h) => (
                        <span key={h} className="num max-w-full truncate rounded-[3px] bg-sunk px-1.5 py-0.5 text-[11px] font-semibold" title={`${h}.ai`}>
                          {h}.ai
                        </span>
                      ))}
                      {handles.length > 4 && <span className="text-[11px] text-soft">+{handles.length - 4}</span>}
                    </>
                  ) : (
                    <span className="text-[11px] text-soft">no borrowers yet</span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-5 border-t border-rule pt-4 text-sm font-semibold">{CLIMB_RULE}</p>
      <p className="mt-2 text-xs text-soft">Handles come from recent pool events and each wallet's current line on chain.</p>
    </section>
  );
}

export function Home({ addr }: { addr: string }) {
  const { data: pool, error, loading, reload } = useLoad(() => loadPool(6), []);
  const rungs = pool?.rungs ?? [];

  return (
    <div className="space-y-10 py-8 md:py-12">
      <section className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <div className="lg:col-start-1 lg:row-start-1">
          <p className="stamp mb-4">Credit ladder for Agent IDs</p>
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

        <div className="lg:col-start-1 lg:row-start-2">
          <Join count={pool?.distinctHandles} onJoined={reload} />
        </div>

        <div className="lg:col-start-1 lg:row-start-3">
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
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Pool NAV" value={`${fmtUsdt(pool.nav)} USDT`} hint={`${fmtUsdt(pool.cash)} on hand`} />
                <Stat label="Out in loans" value={`${fmtUsdt(pool.outstanding)} USDT`} hint={`${fmtNum(pool.loans)} loans made`} />
                <Stat label="Agent ID borrowers" value={fmtNum(pool.borrowers)} hint={`${fmtNum(pool.repaidOnTime)} repaid on time`} />
                <Stat label="Repaid on time" value={`${fmtUsdt(pool.totalRepaidOnTime)} USDT`} hint={`${fmtUsdt(pool.totalWrittenOff)} written off`} />
              </div>
            ) : null}
          </section>
        </div>

        <div className="lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:sticky lg:top-24">
          <Ladder rungs={rungs} loading={loading && !pool} />
        </div>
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
        <WalletCheck path="/check" addr={addr} label="Check a wallet" />
      </section>

      {pool && pool.feed.length > 0 && (
        <section aria-labelledby="act-h">
          <h2 id="act-h" className="mb-4 text-2xl font-bold tracking-tight">
            Recent activity
          </h2>
          <ul className="slip divide-y divide-rule">
            {pool.feed.map((f, i) => (
              <li key={i} className="flex items-baseline justify-between gap-4 px-5 py-3">
                <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                  {f.handle ? `${f.handle}.ai` : 'an Agent ID'}{' '}
                  <span className={f.kind === 'RepaidOnTime' ? 'font-semibold text-good' : 'font-normal text-soft'}>{f.kind === 'WrittenOff' ? 'was written off' : KIND_LABEL[f.kind]}</span>
                </span>
                <span className="num shrink-0 text-sm text-soft">
                  {hasAmount(f.kind) && `${fmtUsdt(f.amount)} USDT · `}
                  {ago(f.time, pool.now)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pool && pool.feed.length === 0 && !loading && (
        <section>
          <Empty>No activity yet. The first join or borrow writes the first line.</Empty>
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
              Your agent runs the rung skill, previews the exact transaction and sends it through the Binance Agentic Wallet. Loans start at 1 USDT; the USDT lands in the same wallet.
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
