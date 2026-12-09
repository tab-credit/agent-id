import { useEffect, useRef, type ElementType, type ReactNode } from 'react';
import { EXPLORER, IS_BSC } from './config.ts';
import { shortAddr } from './lib.ts';

export function ExplorerLink({ kind, value }: { kind: 'tx' | 'address'; value: string }) {
  const base = IS_BSC ? EXPLORER : '';
  const href = kind === 'tx' ? `${base}/tx/${value}` : `${base}/address/${value}`;
  const label = shortAddr(value);
  if (!base) return <span className="num">{label}</span>;
  return (
    <a className="link num" href={href} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

/** Fades and lifts its content once, as it first enters the screen. Content stays visible without script. */
export function Rise({ as, delay = 0, className, children, ...rest }: { as?: ElementType; delay?: number; className?: string; children: ReactNode } & Record<string, unknown>) {
  const Tag = (as ?? 'div') as ElementType;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') return el.classList.add('in');
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.classList.add('in');
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag {...rest} ref={ref} data-rise="" style={{ ['--d' as string]: delay }} className={className}>
      {children}
    </Tag>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="surface p-5 text-[length:var(--text-small)] sm:text-[length:var(--text-body)]">
      <span className="font-bold text-alert">Something went wrong. </span>
      <span className="[overflow-wrap:anywhere]">{message}</span>
      {onRetry && (
        <button type="button" className="btn btn-quiet ml-3 !min-h-10 !px-4" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="surface p-6">{children}</p>;
}

/** Bars shaped like the real content, held still while it loads. */
export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="surface space-y-3 p-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="h-4 w-24 bg-ground" />
          <div className="h-4 flex-1 bg-ground" />
          <div className="h-4 w-16 bg-ground" />
        </div>
      ))}
    </div>
  );
}

/** Read-only box with a copy button. The text is a command, so it is real code. */
export function CopyBox({ value, label = 'Copy' }: { value: string; label?: string }) {
  return (
    <div className="flex items-stretch">
      <code className="code-box min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap px-4 py-3 font-code text-[15px] leading-relaxed [overflow-wrap:anywhere]">{value}</code>
      <button
        type="button"
        className="shrink-0 bg-ink px-5 font-bold text-ground transition-transform hover:bg-accent hover:text-ink active:scale-95"
        onClick={() => void navigator.clipboard?.writeText(value)}
      >
        {label}
      </button>
    </div>
  );
}

/** One figure with its plain-language name above it. */
export function Fig({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[length:var(--text-small)] font-bold">{label}</dt>
      <dd className="num mt-1 text-[length:var(--text-lead)] font-extrabold leading-none tracking-[-0.04em] [overflow-wrap:anywhere]">{value}</dd>
      {hint && <dd className="mt-1 text-[length:var(--text-small)]">{hint}</dd>}
    </div>
  );
}
