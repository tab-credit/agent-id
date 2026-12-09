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
    <p className="flex items-center gap-2 text-[length:var(--text-small)]" title={`Chain id ${CHAIN_ID}`}>
      <span className={`inline-block h-2.5 w-2.5 rounded-full ${error ? 'bg-alert' : stale ? 'bg-accent' : 'bg-good'}`} aria-hidden="true" />
      <span className="font-bold">{IS_BSC ? 'BNB Smart Chain' : 'Preview network'}</span>
      <span>{error ? 'offline' : data !== undefined ? <>block {data.toLocaleString('en-US')}<span className="hidden sm:inline">, read {age ?? 0}s ago</span></> : '...'}</span>
    </p>
  );
}

function Header({ path }: { path: string }) {
  const link = (to: string, label: string) => (
    <a
      href={href(to)}
      aria-current={path === to ? 'page' : undefined}
      className="font-bold underline decoration-transparent decoration-2 underline-offset-8 transition-[text-decoration-color] hover:decoration-ink aria-[current=page]:decoration-ink"
    >
      {label}
    </a>
  );
  return (
    <header className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 pt-5 md:px-8">
      <a href={href('/')} className="text-[28px] font-extrabold leading-none tracking-[-0.06em] no-underline">
        Tab
      </a>
      <nav aria-label="Main" className="order-3 flex w-full gap-4 whitespace-nowrap text-base md:order-none md:w-auto md:gap-6 md:text-[20px]">
        {link('/check', 'Check my tab')}
        {link('/feed', 'Activity')}
        {link('/back', 'Back the pool')}
      </nav>
      <NetworkBadge />
    </header>
  );
}

const CREDITS: { title: string; by: string; licence: string; url: string }[] = [
  { title: 'Millinery Book Ledger', by: 'William Samuel Clark', licence: 'public domain', url: 'https://commons.wikimedia.org/wiki/File:Millinery_Book_Ledger_-_DPLA_-_4e890e62dfe17d454d20da31c89554c8_(page_199).jpg' },
  { title: 'Millinery Book Ledger, cash page', by: 'William Samuel Clark', licence: 'public domain', url: 'https://commons.wikimedia.org/wiki/File:Millinery_Book_Ledger_-_DPLA_-_4e890e62dfe17d454d20da31c89554c8_(page_105).jpg' },
  { title: 'Rural North Carolina General Store', by: 'U.S. Food and Drug Administration', licence: 'public domain', url: 'https://commons.wikimedia.org/wiki/File:Rural_North_Carolina_General_Store_(FDA166)_(8228048934).jpg' },
  { title: 'Hoare Hardware Store, Tekoa, 1900', by: 'DPLA', licence: 'public domain', url: 'https://commons.wikimedia.org/wiki/File:Hoare_Hardware_Store_(interior),_Tekoa,_Washington,_1900_-_DPLA_-_668da5ed96029bda8b82b824227c60ff.jpg' },
  { title: 'SAM PC 1 Tally sticks', by: 'Wikimedia Commons', licence: 'CC BY 3.0', url: 'https://commons.wikimedia.org/w/index.php?curid=8725556' },
];

function Close() {
  return (
    <footer className="on-board mt-40 overflow-hidden bg-board text-chalk">
      <div className="mx-auto grid w-full max-w-[1440px] gap-x-8 gap-y-12 px-5 pt-24 md:grid-cols-12 md:px-8 md:pt-32">
        <div className="md:col-span-7">
          <h2 className="text-[length:var(--text-head)]">Open a tab on your name.ai.</h2>
          <p className="mt-8 max-w-[34ch]">
            No owner, no admin, no fee. A tab you never settle on time stays on the board for good: that Agent ID is frozen.
          </p>
          <a className="btn mt-10" href={href('/check')}>
            Check my tab
          </a>
        </div>
        <dl className="space-y-5 md:col-span-4 md:col-start-9">
          <div>
            <dt className="text-[length:var(--text-small)] font-bold">Tab contract</dt>
            <dd>{RUNG ? <ExplorerLink kind="address" value={RUNG} /> : <span className="num">not configured</span>}</dd>
            <dd className="text-[length:var(--text-small)]">The verified source on BscScan is named Rung.</dd>
          </div>
          <div>
            <dt className="text-[length:var(--text-small)] font-bold">Agent ID contract</dt>
            <dd>
              <ExplorerLink kind="address" value={AGENT_ID} />
            </dd>
          </div>
          <div>
            <dt className="text-[length:var(--text-small)] font-bold">Source code</dt>
            <dd>{IS_BSC && RUNG ? <a className="link" href={`${EXPLORER}/address/${RUNG}#code`} target="_blank" rel="noopener noreferrer">Verified on BscScan</a> : <span>preview network</span>}</dd>
          </div>
        </dl>
      </div>
      <p className="mx-auto mt-24 w-full max-w-[1440px] px-5 text-[length:var(--text-small)] leading-relaxed md:px-8">
        Pictures:{' '}
        {CREDITS.map((c, i) => (
          <span key={c.url}>
            <a className="link" href={c.url} target="_blank" rel="noopener noreferrer">{c.title}</a>, {c.by}, {c.licence}, via Wikimedia Commons{i < CREDITS.length - 1 ? '; ' : '.'}
          </span>
        ))}
      </p>
      <div aria-hidden="true" className="mx-auto mt-6 h-[22vw] w-full max-w-[1440px] select-none overflow-hidden px-5 md:px-8">
        <p className="whitespace-nowrap text-[34vw] font-extrabold leading-[0.8] tracking-[-0.07em] md:text-[30vw]" style={{ transform: 'translateY(8%)' }}>
          Tab
        </p>
      </div>
    </footer>
  );
}

export function App() {
  const { path, params } = useRoute();
  const addr = params.get('a') ?? '';
  useEffect(() => {
    document.documentElement.classList.add('js');
  }, []);
  let page;
  if (!RUNG) page = <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8"><ErrorBox message="No Tab contract is configured for this build." /></div>;
  else if (path === '/feed') page = <Feed />;
  else if (path === '/back') page = <Back />;
  else if (path === '/check') page = <Check addr={addr} />;
  else page = <Home addr={addr} />;
  return (
    <>
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <filter id="chalk" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" />
        </filter>
      </svg>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:m-2 focus:bg-ink focus:p-2 focus:text-ground">
        Skip to content
      </a>
      <Header path={path} />
      <main id="main" className="mx-auto w-full max-w-[1440px] px-5 md:px-8">
        {page}
      </main>
      <Close />
    </>
  );
}
