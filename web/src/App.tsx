import { useEffect, useState } from 'react';
import { client } from './chain.ts';
import { CHAIN_ID, EXPLORER, IS_BSC, AGENT_ID, RUNG } from './config.ts';
import { useLoad } from './hooks.ts';
import { href, useRoute } from './route.ts';
import { ErrorBox, ExplorerLink } from './ui.tsx';
import { Home } from './pages/Home.tsx';
import { Check } from './pages/Check.tsx';
import { Feed } from './pages/Feed.tsx';
import { Back } from './pages/Back.tsx';

function NetworkBadge() {
  const { data, reload, error, okAt } = useLoad(() => client.getBlockNumber(), []);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(reload, 15000);
    return () => clearInterval(t);
  }, [reload]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const age = okAt !== undefined ? Math.max(0, Math.round((now - okAt) / 1000)) : undefined;
  const stale = age !== undefined && age > 30;
  return (
    <p className="num flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" title={`Chain id ${CHAIN_ID}`}>
      <span className={`inline-block h-2 w-2 rounded-full ${error ? 'bg-stamp' : stale ? 'bg-warn' : 'bg-good'}`} aria-hidden="true" />
      <span>
        {IS_BSC ? (
          'BNB Smart Chain'
        ) : (
          <>
            <span className="sm:hidden">Preview</span>
            <span className="hidden sm:inline">Preview network</span>
          </>
        )}
      </span>
      <span className="text-soft">
        {error ? 'offline' : data !== undefined ? `block ${data.toLocaleString('en-US')} · read ${age ?? 0}s ago` : '...'}
      </span>
    </p>
  );
}

function Header({ path }: { path: string }) {
  const link = (to: string, label: string, match: (p: string) => boolean) => (
    <a
      href={href(to)}
      aria-current={match(path) ? 'page' : undefined}
      className={`rounded-[4px] px-3 py-2 font-semibold hover:bg-sunk aria-[current=page]:bg-ink aria-[current=page]:text-slip`}
    >
      {label}
    </a>
  );
  return (
    <header className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 pt-5 md:px-8">
      <a href={href('/')} className="flex items-baseline gap-2 text-2xl font-extrabold tracking-[-0.04em] no-underline">
        Rung
        <span className="num text-xs font-medium tracking-normal text-soft">credit ladder</span>
      </a>
      <nav aria-label="Main" className="order-3 flex w-full gap-1 md:order-none md:w-auto">
        {link('/', 'Pool', (p) => p === '/')}
        {link('/check', 'Check', (p) => p === '/check')}
        {link('/feed', 'Activity', (p) => p === '/feed')}
        {link('/back', 'Back the pool', (p) => p === '/back')}
      </nav>
      <NetworkBadge />
    </header>
  );
}

function Trust() {
  return (
    <footer className="mx-auto mt-24 w-full max-w-[1200px] px-5 pb-12 md:px-8">
      <div className="slip grid gap-6 p-6 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="text-xl font-semibold tracking-tight">No owner. No admin. No fee.</p>
          <p className="mt-2 max-w-prose text-soft">
            The contract has no privileged key. A loan is a debt: repay on time and the line doubles, repay late and that
            Agent ID is frozen forever. The feed shows handles only, resolved from the public Agent ID registry.
          </p>
        </div>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-soft">Rung contract</dt>
            <dd>{RUNG ? <ExplorerLink kind="address" value={RUNG} /> : <span className="num">not configured</span>}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-soft">Agent ID contract</dt>
            <dd>
              <ExplorerLink kind="address" value={AGENT_ID} />
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-soft">Source</dt>
            <dd>{IS_BSC && RUNG ? <a className="num text-sm underline" href={`${EXPLORER}/address/${RUNG}#code`} target="_blank" rel="noopener noreferrer">BscScan code</a> : <span className="num">preview network</span>}</dd>
          </div>
        </dl>
      </div>
    </footer>
  );
}

export function App() {
  const { path, params } = useRoute();
  const addr = params.get('a') ?? '';
  let page;
  if (!RUNG) page = <div className="mx-auto max-w-[1200px] px-5 py-16 md:px-8"><ErrorBox message="No Rung contract is configured for this build." /></div>;
  else if (path === '/feed') page = <Feed />;
  else if (path === '/back') page = <Back />;
  else if (path === '/check') page = <Check addr={addr} />;
  else page = <Home addr={addr} />;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:m-2 focus:bg-ink focus:p-2 focus:text-slip">
        Skip to content
      </a>
      <Header path={path} />
      <main id="main" className="mx-auto w-full max-w-[1200px] px-5 md:px-8">
        {page}
      </main>
      <Trust />
    </>
  );
}
