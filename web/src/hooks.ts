import { useCallback, useEffect, useRef, useState } from 'react';

export type Load<T> = { data?: T; error?: string; loading: boolean; okAt?: number; reload: () => void };

/** Runs fn on mount and whenever deps change; stale responses are dropped. Keeps showing old data while it reloads. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[], enabled = true): Load<T> {
  const [s, setS] = useState<{ data?: T; error?: string; loading: boolean; okAt?: number }>({ loading: enabled });
  const tick = useRef(0);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) {
      setS({ loading: false });
      return;
    }
    const mine = ++tick.current;
    setS((p) => ({ ...p, error: undefined, loading: true }));
    fn().then(
      (data) => mine === tick.current && setS({ data, loading: false, okAt: Date.now() }),
      (e: unknown) => mine === tick.current && setS((p) => ({ ...p, error: message(e), loading: false })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n, enabled]);
  const reload = useCallback(() => setN((x) => x + 1), []);
  return { ...s, reload };
}

export function message(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string };
  return err.shortMessage || err.message || 'Something went wrong.';
}
