import { useState, type ReactNode } from 'react';
import { EXPLORER, IS_BSC, NATIVE } from './config.ts';
import { dropState, fmtAmount, fmtDate, shortAddr, STATUS_LABEL, timeLeft, type StatusName } from './lib.ts';
import type { Drop } from './data.ts';
import { href } from './route.ts';

export function ExplorerLink({ kind, value, text }: { kind: 'address' | 'tx'; value: string; text?: string }) {
  const label = text ?? shortAddr(value);
  if (!IS_BSC) return <span className="num text-sm">{label}</span>;
  return (
    <a className="num text-sm underline" href={`${EXPLORER}/${kind}/${value}`} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

export function Stamp({ tone = 'ink', children, press = false }: { tone?: 'red' | 'ink'; children: ReactNode; press?: boolean }) {
  return <span className={`stamp ${tone === 'red' ? 'stamp-red' : 'stamp-ink'} ${press ? 'press' : ''}`}>{children}</span>;
}

export function StatusStamp({ status }: { status: StatusName }) {
  return (
    <Stamp tone={status === 'Claimable' ? 'red' : 'ink'} press>
      {STATUS_LABEL[status]}
    </Stamp>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="slip flex flex-wrap items-center justify-between gap-4 border-l-4 border-stamp p-4">
      <p className="text-stamp font-semibold">{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-ghost" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="slip tear p-6">
      <p className="text-xl font-semibold tracking-tight">{title}</p>
      {children && <div className="mt-2 text-soft">{children}</div>}
    </div>
  );
}

export function TicketSkeleton() {
  return (
    <div className="ticket" aria-hidden="true">
      <div className="space-y-3 p-5">
        <div className="h-4 w-16 rounded bg-sunk" />
        <div className="h-6 w-2/3 rounded bg-sunk" />
        <div className="h-9 w-1/3 rounded bg-sunk" />
      </div>
      <div className="ticket-stub space-y-3 p-4">
        <div className="h-4 w-20 rounded bg-sunk" />
        <div className="h-2 w-full rounded bg-sunk" />
        <div className="h-4 w-24 rounded bg-sunk" />
      </div>
    </div>
  );
}

export function TokenBadge({ symbol }: { symbol: string }) {
  return (
    <span className="num inline-flex h-7 min-w-7 items-center justify-center rounded-[3px] bg-ink px-1.5 text-xs font-semibold text-slip" aria-hidden="true">
      {symbol.slice(0, 3)}
    </span>
  );
}

export function Ticket({ drop, now, status, index = 0, link = true, title = true }: { drop: Drop; now: number; status?: StatusName; index?: number; link?: boolean; title?: boolean }) {
  const state = dropState(drop, now);
  const left = drop.maxClaims - drop.claimed;
  const pct = drop.maxClaims ? (left / drop.maxClaims) * 100 : 0;
  const body = (
    <>
      <div className="flex min-w-0 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="num text-sm text-soft">
            {drop.id >= 0 ? `#${drop.id}` : 'Preview'}
            {drop.handleList && <span className="ml-2 rounded-[3px] bg-sunk px-1.5 py-0.5 text-xs">named handles</span>}
          </p>
          {status && <StatusStamp status={status} />}
        </div>
        {title && <h3 className="text-xl leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]">{drop.title || 'Untitled drop'}</h3>}
        <p className="mt-auto flex flex-wrap items-baseline gap-x-2">
          <TokenBadge symbol={drop.symbol} />
          <span className="num text-3xl font-medium tracking-tight">{fmtAmount(drop.amountPerClaim, drop.decimals)}</span>
          <span className="num text-lg">{drop.symbol}</span>
          <span className="text-soft">per human</span>
        </p>
      </div>
      <div className="ticket-stub flex flex-col justify-between gap-2 p-4">
        <div>
          <p className="num text-sm">
            <span className="font-semibold">{left}</span> of {drop.maxClaims} left
          </p>
          <div className="mt-1 h-1.5 rounded-full bg-sunk" role="img" aria-label={`${left} of ${drop.maxClaims} shares left`}>
            <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-3">
          <p className="num text-sm leading-tight">
            {state === 'open' ? (
              <>
                ends {fmtDate(drop.deadline)}
                <br />
                <span className="text-soft">{timeLeft(drop.deadline, now)}</span>
              </>
            ) : (
              <span className="text-soft">{state === 'exhausted' ? 'all claimed' : state === 'closed' ? 'closed' : 'ended ' + fmtDate(drop.deadline)}</span>
            )}
          </p>
          <Stamp>1 per human</Stamp>
        </div>
      </div>
    </>
  );
  const cls = 'ticket settle w-full text-left';
  return link ? (
    <a href={href(`/drop/${drop.id}`, {})} className={cls} style={{ '--i': index } as React.CSSProperties}>
      {body}
    </a>
  ) : (
    <div className={cls} style={{ '--i': index } as React.CSSProperties}>
      {body}
    </div>
  );
}

export function CopyBox({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <div className="slip p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">{label}</p>
        <button type="button" className="btn btn-ghost min-h-9 px-3 text-sm" onClick={copy}>
          {done ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className="num mt-2 text-sm leading-relaxed break-all select-all">{value}</p>
      {hint && <p className="hint">{hint}</p>}
      <span className="sr-only" aria-live="polite">
        {done ? 'Copied to clipboard' : ''}
      </span>
    </div>
  );
}

export function tokenName(d: { token: string; symbol: string }) {
  return d.token === NATIVE ? 'BNB (native)' : d.symbol;
}
