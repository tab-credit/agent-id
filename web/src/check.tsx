import { useId, useState } from 'react';
import { isAddr } from './lib.ts';
import { go } from './route.ts';

/** The visitor's own wallet address, kept in the URL so a result can be shared and survives navigation. */
export function WalletCheck({
  path,
  addr,
  label = 'Check a wallet',
  fieldLabel = 'Wallet address',
}: {
  path: string;
  addr: string;
  label?: string;
  fieldLabel?: string;
}) {
  const uid = useId();
  const headingId = `${uid}-h`;
  const inputId = `${uid}-i`;
  const hintId = `${uid}-hint`;
  const [text, setText] = useState(addr);
  const [bad, setBad] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!isAddr(t)) return setBad(true);
    setBad(false);
    go(path, { a: t });
  };
  return (
    <form onSubmit={submit} className="slip p-5" aria-labelledby={headingId}>
      <h2 id={headingId} className="text-xl font-semibold tracking-tight">
        {label}
      </h2>
      <label htmlFor={inputId} className="label mt-3">
        {fieldLabel}
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id={inputId}
          className="field num text-sm"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="0x..."
          autoComplete="off"
          spellCheck={false}
          aria-invalid={bad}
          aria-describedby={hintId}
        />
        <button type="submit" className="btn shrink-0">
          Check
        </button>
      </div>
      <p id={hintId} className={`hint ${bad ? 'text-stamp font-semibold' : ''}`}>
        {bad
          ? 'That is not a wallet address. It starts with 0x and has 40 more characters.'
          : 'Paste your own address. Rung only reads public chain data and never asks you to connect, scan or sign in.'}
      </p>
      {addr && (
        <button type="button" className="mt-3 text-sm underline" onClick={() => go(path)}>
          Clear address
        </button>
      )}
    </form>
  );
}
