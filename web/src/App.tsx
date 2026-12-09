import { useEffect } from 'react';
import { client } from './chain.ts';
import { CHAIN_ID, EXPLORER, IS_BSC, AGENT_ID, RUNG } from './config.ts';
import { useLoad } from './hooks.ts';
import { href, useRoute } from './route.ts';
import { shortAddr } from './lib.ts';
import { usdtAddress } from './data.ts';
import { connect, disconnect, useWallet } from './wallet.ts';
import { CopyButton, ErrorBox } from './ui.tsx';
import { Home } from './pages/Home.tsx';
import { Check } from './pages/Check.tsx';
import { Feed } from './pages/Feed.tsx';
import { Back } from './pages/Back.tsx';

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M3 7a3 3 0 0 1 3-3h7.5a3 3 0 0 1 2.4 1.2L17.4 7H22a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#FCD535" />
      <path d="M9 13h10M14 13v7" stroke="#0B0E11" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function NetworkChip() {
  const { data, reload, error } = useLoad(() => client.getBlockNumber(), []);
  useEffect(() => {
    const t = setInterval(reload, 15000);
    return () => clearInterval(t);
  }, [reload]);
  return (
    <p className="flex h-8 items-center gap-2 rounded-[8px] border border-line bg-panel px-3 text-xs" title={`Chain id ${CHAIN_ID}`}>
      <span className={`inline-block h-2 w-2 rounded-full ${error ? 'bg-bad' : 'bg-good'}`} aria-hidden="true" />
      <span className="font-medium">{IS_BSC ? 'BNB Chain' : 'Preview network'}</span>
      <span className="text-mute">{error ? 'offline' : data !== undefined ? `Block ${data.toLocaleString('en-US')}` : '...'}</span>
    </p>
  );
}

function ConnectButton() {
  const { account } = useWallet();
  return account ? (
    <button type="button" className="btn btn-ghost !min-h-8 !px-3 !text-xs" onClick={() => void disconnect()} title="Disconnect wallet">
      {shortAddr(account)}
    </button>
  ) : (
    <button type="button" className="btn !min-h-8 !px-3 !text-xs" onClick={() => void connect().catch(() => undefined)}>
      Connect
    </button>
  );
}

const NAV = [
  ['/', 'Borrow'],
  ['/feed', 'Activity'],
  ['/back', 'Supply'],
  ['/check', 'Check'],
] as const;

function Header({ path }: { path: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ground">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-6 px-4 md:h-16 md:flex-nowrap md:px-8">
        <div className="flex h-16 items-center gap-10">
          <a href={href('/')} className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <Logo />
            Tab
          </a>
          <nav aria-label="Main" className="hidden gap-1 md:flex">
            {NAV.map(([to, label]) => (
              <a key={to} href={href(to)} aria-current={path === to ? 'page' : undefined} className="rounded-[8px] px-3 py-2 text-sm font-medium text-mute hover:text-ink aria-[current=page]:bg-raised aria-[current=page]:text-accent">
                {label}
              </a>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <NetworkChip />
          <ConnectButton />
        </div>
        <nav aria-label="Main" className="hide-scroll -mx-1 flex w-full gap-1 overflow-x-auto pb-2 md:hidden">
          {NAV.map(([to, label]) => (
            <a key={to} href={href(to)} aria-current={path === to ? 'page' : undefined} className="rounded-[8px] px-3 py-2 text-sm font-medium text-mute aria-[current=page]:bg-raised aria-[current=page]:text-accent">
              {label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

function AddrRow({ label, value, note }: { label: string; value?: string; note?: string }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-x-4 gap-y-2 border-b border-line py-3 last:border-b-0 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <p className="label">{label}</p>
        {note && <p className="label">{note}</p>}
      </div>
      {value ? (
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-sm">
            <span className="hidden lg:inline">{value}</span>
            <span className="lg:hidden">{shortAddr(value)}</span>
          </span>
          <CopyButton value={value} />
          {IS_BSC && (
            <a className="btn btn-ghost !min-h-8 !px-3 !text-xs" href={`${EXPLORER}/address/${value}`} target="_blank" rel="noopener noreferrer">
              BscScan
            </a>
          )}
        </div>
      ) : (
        <span className="text-sm text-mute">...</span>
      )}
    </div>
  );
}

function Footer() {
  const { data: usdt } = useLoad(() => (RUNG ? usdtAddress() : Promise.reject(new Error('none'))), [], Boolean(RUNG));
  return (
    <footer className="mt-12 border-t border-line">
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 md:px-8">
        <h2 className="text-base">Contracts</h2>
        <div className="panel mt-4 px-5">
          {RUNG && <AddrRow label="Tab contract" value={RUNG} note="Verified source: Rung" />}
          <AddrRow label="Agent ID contract" value={AGENT_ID} />
          <AddrRow label="USDT" value={usdt} />
        </div>
        <p className="mt-4 text-sm text-mute">No owner. No admin. No fee.</p>
      </div>
    </footer>
  );
}

export function App() {
  const { path, params } = useRoute();
  const addr = params.get('a') ?? '';
  let page;
  if (!RUNG) page = <div className="py-10"><ErrorBox message="No Tab contract is configured for this build." /></div>;
  else if (path === '/feed') page = <Feed />;
  else if (path === '/back') page = <Back />;
  else if (path === '/check') page = <Check addr={addr} />;
  else page = <Home addr={addr} />;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:m-2 focus:rounded-[8px] focus:bg-accent focus:p-2 focus:text-ground">
        Skip to content
      </a>
      <Header path={path} />
      <main id="main" className="mx-auto w-full max-w-[1440px] px-4 md:px-8">
        {page}
      </main>
      <Footer />
    </>
  );
}
