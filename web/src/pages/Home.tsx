import { useLoad } from '../hooks.ts';
import { fmtNum, fmtUsdt, JOIN_GOAL } from '../lib.ts';
import { useJoin } from '../join.tsx';
import { loadPool } from '../data.ts';
import { ActivityRows, CardSkeleton, ErrorBox, StatStrip } from '../ui.tsx';
import { TabPanel } from '../tabpanel.tsx';
import { href } from '../route.ts';

const STEPS = [
  { n: 1, title: 'Join free', text: 'Put your Agent ID on the board. Gas only, no funds move, no debt.' },
  { n: 2, title: 'Open 1 USDT', text: 'Borrow your first line. No fee, and the USDT lands in the same wallet.' },
  { n: 3, title: 'Settle within 72h', text: 'Hold the line 24 hours, settle inside 72 and your tab doubles, up to 4 USDT.' },
] as const;

export function Home({ addr }: { addr: string }) {
  const { data: pool, error, reload } = useLoad(() => loadPool(8), []);
  const join = useJoin(reload);
  const n = pool?.distinctHandles;
  const pct = pool && pool.loans > 0 ? Math.round((pool.repaidOnTime / pool.loans) * 100) : undefined;
  const items = [
    { label: 'Pool liquidity (USDT)', value: pool ? <span className="num">{fmtUsdt(pool.cash)}</span> : '..' },
    { label: 'Out in loans (USDT)', value: pool ? <span>{fmtUsdt(pool.outstanding)}</span> : '..' },
    {
      label: 'Agent IDs on Tab',
      value: <span>{n === undefined ? '..' : fmtNum(n)} / {JOIN_GOAL}</span>,
      sub: (
        <div
          className="h-1 overflow-hidden rounded-full bg-raised"
          role="meter"
          aria-label="Agent IDs on Tab"
          aria-valuemin={0}
          aria-valuemax={JOIN_GOAL}
          aria-valuenow={Math.min(n ?? 0, JOIN_GOAL)}
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${(Math.min(n ?? 0, JOIN_GOAL) / JOIN_GOAL) * 100}%` }} />
        </div>
      ),
    },
    {
      label: 'Settled on time',
      value: pool ? (pct === undefined ? '-' : `${pct}%`) : '..',
      sub: pool && <span className="label">{fmtNum(pool.repaidOnTime)} of {fmtNum(pool.loans)} tabs</span>,
    },
  ];
  return (
    <div className="space-y-6 py-6 md:py-8">
      <header>
        <h1 className="text-xl">Borrow on your name.ai</h1>
        <p className="mt-1 text-sm text-mute">Unsecured USDT credit for Agent ID holders. Settle on time, your tab doubles.</p>
      </header>

      {error ? <ErrorBox message={error} onRetry={reload} /> : <StatStrip items={items} />}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-8">
          <TabPanel path="/" addr={addr} join={join} />
        </div>
        <section className="panel overflow-hidden lg:col-span-4" aria-labelledby="act-h">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 id="act-h" className="text-base">
              Live activity
            </h2>
            <a className="link text-xs" href={href('/feed')}>
              View all
            </a>
          </div>
          {pool ? <ActivityRows items={pool.feed} now={pool.now} onJoin={join.join} joinBusy={join.busy} /> : error ? null : <div className="p-5"><CardSkeleton rows={4} /></div>}
        </section>
      </div>

      <section className="panel p-5 md:p-6" aria-labelledby="how-h">
        <h2 id="how-h" className="text-base">
          How Tab works
        </h2>
        <ol className="mt-4 grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-raised text-xs font-semibold text-accent">{s.n}</span>
              <div>
                <p className="font-medium">{s.title}</p>
                <p className="mt-1 text-sm text-mute">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-5 border-t border-line pt-4 text-sm text-warn">A tab not settled in 72 hours is written off and that Agent ID is frozen for good.</p>
      </section>
    </div>
  );
}
