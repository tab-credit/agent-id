import { useState, type ReactNode } from 'react';
import { EXPLORER, IS_BSC, RUNG } from './config.ts';
import { ACTION, ago, fmtUsdt, hasAmount, shortAddr } from './lib.ts';
import type { FeedItem } from './data.ts';

const ExtIcon = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 2h5v5M14 2L7.5 8.5M12 9.5V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3.5" />
  </svg>
);

export function ExplorerLink({ kind, value }: { kind: 'tx' | 'address'; value: string }) {
  const base = IS_BSC ? EXPLORER : '';
  const href = kind === 'tx' ? `${base}/tx/${value}` : `${base}/address/${value}`;
  const label = shortAddr(value);
  if (!base) return <span>{label}</span>;
  return (
    <a className="link" href={href} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

export function CopyButton({ value, label = 'Copy', className = '' }: { value: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`btn btn-ghost !min-h-8 !px-3 !text-xs ${className}`}
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? 'Copied' : label}
    </button>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="panel flex flex-wrap items-center gap-3 border-bad/40 p-4 text-sm">
      <span className="font-medium text-bad">Something went wrong.</span>
      <span className="min-w-0 text-mute [overflow-wrap:anywhere]">{message}</span>
      {onRetry && (
        <button type="button" className="btn btn-ghost !min-h-8 !px-3" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="panel p-6 text-sm text-mute">{children}</p>;
}

/** Bars shaped like the real content, held still while it loads. */
export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="panel space-y-3 p-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="h-4 w-24 rounded bg-raised" />
          <div className="h-4 flex-1 rounded bg-raised" />
          <div className="h-4 w-16 rounded bg-raised" />
        </div>
      ))}
    </div>
  );
}

/** Read-only text box with a copy button. Text face, not code: it is a sentence you hand to your agent. */
export function CopyBox({ value, label = 'Copy' }: { value: string; label?: string }) {
  return (
    <div className="flex items-stretch gap-2 rounded-[8px] border border-line bg-ground p-2 pl-3">
      <p className="min-w-0 flex-1 self-center py-1 text-sm [overflow-wrap:anywhere]">{value}</p>
      <CopyButton value={value} label={label} className="shrink-0 self-start" />
    </div>
  );
}

/** One figure with its plain-language name above it. */
export function Fig({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="label">{label}</dt>
      <dd className="mt-1 text-lg font-semibold leading-tight [overflow-wrap:anywhere]">{value}</dd>
      {hint && <dd className="label mt-1">{hint}</dd>}
    </div>
  );
}

export function Pill({ tone, children }: { tone: 'good' | 'accent' | 'bad' | 'warn' | 'mute'; children: ReactNode }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

/** Stat strip: one panel, vertical borders between cells, 2x2 on a phone. */
export function StatStrip({ items }: { items: { label: string; value: ReactNode; sub?: ReactNode }[] }) {
  return (
    <dl className="panel grid grid-cols-2 overflow-hidden md:grid-cols-4">
      {items.map((s, i) => (
        <div
          key={s.label}
          className={`min-w-0 p-4 md:p-5 ${i % 2 === 1 ? 'border-l border-line' : ''} ${i >= 2 ? 'border-t border-line md:border-t-0' : ''} ${i > 0 ? 'md:border-l md:border-line' : ''}`}
        >
          <dt className="label">{s.label}</dt>
          <dd className="mt-1 text-lg font-semibold leading-tight md:text-xl">{s.value}</dd>
          {s.sub && <dd className="mt-2">{s.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

const txHref = IS_BSC && RUNG ? `${EXPLORER}/address/${RUNG}#events` : undefined;

/** Activity rows: a table on desktop, a list on a phone. One component for the home panel and the feed. */
export function ActivityRows({ items, now, onJoin, joinBusy }: { items: FeedItem[]; now: number; onJoin?: () => void; joinBusy?: boolean }) {
  if (!items.length)
    return (
      <div className="flex flex-col items-start gap-4 p-5">
        <p className="text-sm text-mute">No tabs yet. Be the first name on the board.</p>
        {onJoin && (
          <button type="button" className="btn" onClick={onJoin} disabled={joinBusy}>
            {joinBusy ? 'Joining...' : 'Join Tab'}
          </button>
        )}
      </div>
    );
  return (
    <div role="table" aria-label="Activity">
      <div role="row" className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_24px] gap-3 border-b border-line px-5 py-3 text-xs text-mute md:grid">
        <span role="columnheader">Agent ID</span>
        <span role="columnheader">Action</span>
        <span role="columnheader" className="text-right">Amount</span>
        <span role="columnheader" className="text-right">Time</span>
        <span role="columnheader" className="sr-only">BscScan</span>
      </div>
      {items.map((e, i) => {
        const a = ACTION[e.kind];
        const amount = hasAmount(e.kind) ? `${fmtUsdt(e.amount)} USDT` : '';
        return (
          <div
            key={`${e.time}-${e.handle}-${i}`}
            role="row"
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-line px-5 py-3 last:border-b-0 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_24px]"
          >
            <span role="cell" className="min-w-0 truncate font-medium">{e.handle ? `${e.handle}.ai` : 'An Agent ID'}</span>
            <span role="cell" className="justify-self-end md:justify-self-start"><Pill tone={a.tone}>{a.label}</Pill></span>
            <span role="cell" className="text-xs text-mute md:text-right md:text-sm md:text-ink">{amount}</span>
            <span role="cell" className="justify-self-end text-xs text-mute md:text-right md:text-sm">{ago(e.time, now)}</span>
            <span role="cell" className="hidden md:block">
              {txHref && (
                <a href={txHref} target="_blank" rel="noopener noreferrer" aria-label="Tab contract events on BscScan" className="text-mute hover:text-accent">
                  <ExtIcon />
                </a>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
