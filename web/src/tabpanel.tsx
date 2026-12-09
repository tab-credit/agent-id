import { useId, useState } from 'react';
import { useLoad } from './hooks.ts';
import { loadCheck } from './data.ts';
import { HAS_BRIEF, EXAMPLE_BORROWER } from './config.ts';
import {
  borrowPrompt,
  climbWindow,
  CLIMB_RULE,
  fmtDateTime,
  fmtNum,
  fmtUsdt,
  isAddr,
  joinPrompt,
  MIN_HOLD_SECONDS,
  repayPrompt,
  RUNGS,
  shortAddr,
  STATUS_LABEL,
  STATUS_TEXT,
  tabCommand,
  timeLeft,
} from './lib.ts';
import type { Address } from './chain.ts';
import { CardSkeleton, CopyBox, ErrorBox, ExplorerLink, Fig, Pill } from './ui.tsx';
import { go } from './route.ts';
import { useWallet } from './wallet.ts';
import type { JoinState } from './join.tsx';

type Mode = 'join' | 'open' | 'settle';

function Ladder({ line }: { line: bigint }) {
  return (
    <div role="list" aria-label="Credit ladder" className="grid grid-cols-3 gap-2">
      {RUNGS.map((r) => {
        const reached = line >= r.units;
        const current = line === r.units;
        return (
          <div key={r.label} role="listitem" aria-current={current ? 'step' : undefined}>
            <div className={`h-2 rounded-full ${reached ? 'bg-accent' : 'bg-raised'} ${current ? 'ring-2 ring-accent/40 ring-offset-2 ring-offset-panel' : ''}`} />
            <p className={`mt-2 text-sm font-semibold ${current ? 'text-accent' : reached ? 'text-ink' : 'text-mute'}`}>{r.label}</p>
            <p className="label">{r.step}</p>
          </div>
        );
      })}
    </div>
  );
}

function AddressForm({ path, addr, wallet }: { path: string; addr: string; wallet?: string }) {
  const uid = useId();
  const [text, setText] = useState(addr);
  const [bad, setBad] = useState(false);
  const example = EXAMPLE_BORROWER && isAddr(EXAMPLE_BORROWER) ? EXAMPLE_BORROWER : '';
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!isAddr(t)) return setBad(true);
    setBad(false);
    go(path, { a: t });
  };
  return (
    <form onSubmit={submit}>
      <label htmlFor={`${uid}-i`} className="label">
        {wallet && !addr ? 'Connected wallet' : 'Wallet address'}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={`${uid}-i`}
          className="field"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={wallet ?? '0x...'}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={bad}
          aria-describedby={`${uid}-hint`}
        />
        <button type="submit" className="btn btn-ghost shrink-0">
          Check
        </button>
      </div>
      <p id={`${uid}-hint`} className={`mt-2 text-xs ${bad ? 'text-bad' : 'text-mute'}`}>
        {bad
          ? 'That is not a wallet address. It starts with 0x and has 40 more characters.'
          : 'Reading needs no wallet connection. Tab only reads public chain data.'}
        {example && !addr && (
          <>
            {' '}
            <a className="link" href={`#${path}?a=${example}`}>
              Try an example
            </a>
          </>
        )}
        {addr && (
          <>
            {' '}
            <button type="button" className="link" onClick={() => go(path)}>
              Clear address
            </button>
          </>
        )}
      </p>
    </form>
  );
}

export function TabPanel({ path, addr, join, wide = false }: { path: string; addr: string; join: JoinState; wide?: boolean }) {
  const wallet = useWallet();
  const [mode, setMode] = useState<Mode>('join');
  const target = isAddr(addr) ? (addr as Address) : !addr && wallet.account ? wallet.account : undefined;
  const { data, error, loading, reload } = useLoad(() => loadCheck(target as Address), [target], Boolean(target));

  const status = data?.status;
  const line = data?.loan.line ?? 0n;
  const dueSoon = data && status === 'HasLoan' && data.loan.dueAt > data.now && data.loan.dueAt - data.now <= MIN_HOLD_SECONDS;
  const bad = status === 'Frozen' || status === 'Overdue';

  const prompt = mode === 'join' ? joinPrompt : mode === 'open' ? (target ? borrowPrompt(target) : 'Use the tab skill to open my tab on BNB Chain with my Agentic Wallet') : target ? repayPrompt(target) : 'Use the tab skill to settle my tab on BNB Chain with my Agentic Wallet';
  const hint =
    mode === 'join'
      ? 'Join Tab for gas only. No funds move, no debt, once per Agent ID.'
      : mode === 'open'
        ? 'Borrow your first 1 USDT. No fee, due in 72 hours. The tab skill previews the exact transaction and waits for your confirmation; this site never sends a borrow.'
        : 'Settling is two transactions: an exact USDT approval, then the repay. Each gets its own preview and confirmation in the agent flow.';

  const head = (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="join-h" className="text-lg">
          Your tab
        </h2>
        {status && <Pill tone={bad ? 'bad' : status === 'HasLoan' ? 'accent' : status === 'CanBorrow' ? 'good' : 'mute'}>{STATUS_LABEL[status]}</Pill>}
      </div>
      <div className="mt-4">
        <AddressForm path={path} addr={addr} wallet={wallet.account} />
      </div>
    </div>
  );

  const result = (
    <div className="min-w-0 space-y-5">
      {!target ? (
        <p className="text-sm text-mute">Paste an Agentic Wallet address, or connect a wallet, to read your line from BNB Chain.</p>
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : loading && !data ? (
        <CardSkeleton rows={3} />
      ) : data ? (
        <>
          <div className="min-w-0">
            <p className="break-all text-base font-semibold">{data.handle ? `${data.handle}.ai` : shortAddr(target)}</p>
            <p className="label mt-1 break-all">{target}</p>
            <p className={`mt-3 text-sm ${bad ? 'text-bad' : 'text-mute'}`}>{STATUS_TEXT[data.status]}</p>
          </div>
          {data.status !== 'NoAgentId' && (
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Fig label="Credit line" value={`${fmtUsdt(data.loan.line)} USDT`} />
              <Fig label="Settled on time" value={`${fmtNum(data.loan.onTimeRepays)}x`} />
              <Fig label="Pool cash" value={`${fmtUsdt(data.cash)} USDT`} />
              {(data.status === 'HasLoan' || data.status === 'Overdue') && <Fig label="Due" value={data.loan.dueAt ? timeLeft(data.loan.dueAt, data.now) : '-'} hint={`Open: ${fmtUsdt(data.loan.principal)} USDT`} />}
            </dl>
          )}
          {dueSoon && <p className="text-sm font-medium text-warn">Due within a day.</p>}
          {data.status === 'HasLoan' && data.loan.dueAt > 0 && (
            <p className="text-sm text-mute">
              Your tab doubles if settled after {fmtDateTime(climbWindow(data.loan.dueAt).after)} and before {fmtDateTime(climbWindow(data.loan.dueAt).before)}.
            </p>
          )}
          {data.loan.writtenOff && <p className="text-sm text-bad">This tab was already written off. Settling returns the USDT to the pool; the Agent ID stays frozen.</p>}
          {data.status === 'NoAgentId' && <p className="text-sm text-mute">Agent IDs are issued in the Binance App under Wallet, then Agent ID. Once this address holds one, check again.</p>}
          {data.status === 'Frozen' && <p className="text-sm text-mute">Frozen is permanent. The record belongs to the handle, and the handle cannot move to another wallet.</p>}
          {data.status === 'PoolEmpty' && <p className="text-sm text-mute">The pool has no USDT on hand, so new tabs are paused until a backer supplies.</p>}
        </>
      ) : null}
      <div>
        <p className="label mb-3">Credit ladder</p>
        <Ladder line={line} />
        <p className="label mt-3">{CLIMB_RULE}.</p>
      </div>
    </div>
  );

  const actions = (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={join.join} disabled={join.busy}>
          {join.busy ? 'Joining...' : 'Join Tab'}
        </button>
        <button type="button" className="btn btn-ghost" aria-pressed={mode === 'open'} onClick={() => setMode(mode === 'open' ? 'join' : 'open')}>
          Open tab
        </button>
        <button type="button" className="btn btn-ghost" aria-pressed={mode === 'settle'} onClick={() => setMode(mode === 'settle' ? 'join' : 'settle')}>
          Settle tab
        </button>
      </div>
      {join.notice && (
        <p role="status" className={`text-sm font-medium [overflow-wrap:anywhere] ${join.notice.ok ? 'text-good' : 'text-bad'}`}>
          {join.notice.text} {join.notice.hash && <ExplorerLink kind="tx" value={join.notice.hash} />}
        </p>
      )}
      <div>
        <p className="label mb-2">{mode === 'join' ? 'Agent ID in your Agentic Wallet? Tell your agent' : mode === 'open' ? 'Open a tab through your agent' : 'Settle through your agent'}</p>
        <CopyBox value={prompt} />
        <p className="label mt-2">{hint}</p>
        {mode === 'open' && data?.status === 'CanBorrow' && target && (
          <div className="mt-3">
            <p className="label mb-2">Or run the CLI</p>
            <CopyBox value={tabCommand(`borrow ${fmtUsdt(data.loan.line)} --from ${target}`)} />
          </div>
        )}
        {HAS_BRIEF && (
          <p className="label mt-3">
            Exact wallet commands for Join Tab, Open tab and Settle tab:{' '}
            <a className="link" href="agent-brief.txt">
              agent-brief.txt
            </a>
          </p>
        )}
      </div>
    </div>
  );

  return (
    <section className="panel p-5 md:p-6" aria-labelledby="join-h">
      {head}
      {wide ? (
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          {result}
          {actions}
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {result}
          <div className="border-t border-line pt-6">{actions}</div>
        </div>
      )}
    </section>
  );
}
