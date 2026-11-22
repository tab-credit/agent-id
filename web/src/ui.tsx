import type { ReactNode } from 'react';
import { EXPLORER, IS_BSC } from './config.ts';
import { shortAddr } from './lib.ts';

export function ExplorerLink({ kind, value }: { kind: 'tx' | 'address'; value: string }) {
  const base = IS_BSC ? EXPLORER : '';
  const href = kind === 'tx' ? `${base}/tx/${value}` : `${base}/address/${value}`;
  const label = kind === 'tx' ? shortAddr(value) : shortAddr(value);
  if (!base) return <span className="num text-sm">{label}</span>;
  return (
    <a className="num text-sm underline decoration-rule underline-offset-4 hover:decoration-ink" href={href} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

/** Rubber-stamp style status pill. */
export function Stamp({ tone = 'ink', children }: { tone?: 'red' | 'ink' | 'plain'; children: ReactNode }) {
  const cls = tone === 'red' ? 'stamp stamp-red' : tone === 'ink' ? 'stamp stamp-ink' : 'stamp';
  return <span className={cls}>{children}</span>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="slip border-l-4 border-l-stamp p-4 text-sm">
      <span className="font-semibold text-stamp">Something went wrong. </span>
      <span className="text-soft [overflow-wrap:anywhere]">{message}</span>
      {onRetry && (
        <button type="button" className="btn-ghost ml-3" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="slip p-6 text-center text-soft">{children}</p>;
}

/** Skeleton rows shaped like the real content. */
export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="slip space-y-3 p-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="h-4 w-24 animate-pulse rounded bg-sunk" />
          <div className="h-4 flex-1 animate-pulse rounded bg-sunk" />
          <div className="h-4 w-16 animate-pulse rounded bg-sunk" />
        </div>
      ))}
    </div>
  );
}

/** Read-only box with a copy button. */
export function CopyBox({ value, label = 'Copy' }: { value: string; label?: string }) {
  return (
    <div className="flex items-stretch gap-0 overflow-hidden rounded-[4px] shadow-[inset_0_0_0_1px_var(--color-rule)]">
      <code className="num min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap bg-sunk px-3 py-2.5 text-[13px] leading-relaxed [overflow-wrap:anywhere]">{value}</code>
      <button
        type="button"
        className="shrink-0 border-l border-rule bg-slip px-3 text-sm font-semibold hover:bg-paper"
        onClick={() => void navigator.clipboard?.writeText(value)}
      >
        {label}
      </button>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="slip min-w-0 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-soft">{label}</p>
      <p className="num mt-1 text-xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">{value}</p>
      {hint && <p className="mt-1 text-sm text-soft [overflow-wrap:anywhere]">{hint}</p>}
    </div>
  );
}
