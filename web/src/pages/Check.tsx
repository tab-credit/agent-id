import { useLoad } from '../hooks.ts';
import { isAddr, shortAddr } from '../lib.ts';
import { borrowPrompt, climbWindow, fmtDateTime, fmtUsdt, fmtNum, nextLine, repayPrompt, rungCommand, STATUS_LABEL, STATUS_TEXT, timeLeft } from '../lib.ts';
import { loadCheck } from '../data.ts';
import type { Address } from '../chain.ts';
import { EXAMPLE_BORROWER } from '../config.ts';
import { CardSkeleton, CopyBox, Empty, ErrorBox, Stamp } from '../ui.tsx';
import { WalletCheck } from '../check.tsx';
import { href } from '../route.ts';

const RESULTS = [
  { label: 'Can borrow', text: 'The line is open. Borrow the full line, hold a day, repay on time to climb.' },
  { label: 'Loan open', text: 'A loan is open or overdue. Repay by the deadline; late freezes the handle.' },
  { label: 'Frozen', text: 'Frozen is permanent. A late repay or write-off locks that Agent ID forever.' },
];

export function Check({ addr }: { addr: string }) {
  return (
    <div className="mx-auto max-w-6xl py-10 md:py-14">
      <header className="max-w-2xl">
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] md:text-5xl">Check your line</h1>
        <p className="mt-3 text-lg text-soft">
          Paste an Agentic Wallet address to read its credit line, open loan and status from public chain data. No wallet connection, scan or signature.
        </p>
      </header>
      <div className="mt-8">
        {!addr ? (
          <Prompt />
        ) : !isAddr(addr) ? (
          <Invalid addr={addr} />
        ) : (
          <Result addr={addr as Address} />
        )}
      </div>
    </div>
  );
}

function Prompt() {
  const example = EXAMPLE_BORROWER && isAddr(EXAMPLE_BORROWER) ? EXAMPLE_BORROWER : '';
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="min-w-0 space-y-6">
        <section aria-labelledby="results-h">
          <h2 id="results-h" className="text-xl font-bold tracking-tight">
            What a check can say
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {RESULTS.map((r) => (
              <div key={r.label} className="slip p-4">
                <p className="text-sm font-semibold">{r.label}</p>
                <p className="mt-1 text-sm text-soft">{r.text}</p>
              </div>
            ))}
          </div>
        </section>
        <WalletCheck path="/check" addr="" label="Check a wallet" />
        {example && (
          <p className="text-sm text-soft">
            No address handy?{' '}
            <a className="btn btn-ghost" href={href('/check', { a: example })}>
              Try an example
            </a>
          </p>
        )}
      </div>
      <aside className="space-y-4">
        <section className="slip p-5">
          <h2 className="font-semibold">The climb rule</h2>
          <p className="mt-2 text-sm text-soft">
            Borrow the full line, hold it at least 24 hours and repay within 72 hours. The line doubles up to 4 USDT. Late repayment freezes the Agent ID for good.
          </p>
        </section>
        <section className="slip p-5">
          <h2 className="font-semibold">Read only</h2>
          <p className="mt-2 text-sm text-soft">
            This page only reads public chain data. Borrowing and repaying stay inside your agent workflow.
          </p>
        </section>
      </aside>
    </div>
  );
}

function Invalid({ addr }: { addr: string }) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <ErrorBox message={`"${addr}" is not a wallet address. It starts with 0x and has 40 more characters.`} />
      <WalletCheck path="/check" addr="" label="Try another address" />
    </div>
  );
}

function Result({ addr }: { addr: Address }) {
  const { data, error, loading, reload } = useLoad(() => loadCheck(addr), [addr]);

  if (error)
    return (
      <div className="mx-auto max-w-3xl py-8">
        <ErrorBox message={error} onRetry={reload} />
      </div>
    );
  if (loading && !data)
    return (
      <div className="mx-auto max-w-3xl py-8">
        <CardSkeleton rows={5} />
      </div>
    );
  if (!data)
    return (
      <div className="mx-auto max-w-3xl py-8">
        <Empty>Nothing to show.</Empty>
      </div>
    );

  const { status, loan, handle, cash } = data;
  const name = handle ? `${handle}.ai` : shortAddr(addr);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        <section className="slip p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold uppercase tracking-[0.08em] text-soft">Credit check</p>
              <h2 className="mt-2 break-words text-3xl font-extrabold tracking-[-0.03em] md:text-4xl">{name}</h2>
              <p className="num mt-2 break-all text-sm text-soft">{addr}</p>
            </div>
            <Stamp tone={status === 'Frozen' || status === 'Overdue' ? 'red' : status === 'CanBorrow' ? 'plain' : 'ink'}>
              {STATUS_LABEL[status]}
            </Stamp>
          </div>
          <p className="mt-5 border-t border-rule pt-5 text-soft">{STATUS_TEXT[status]}</p>
          {status !== 'NoAgentId' && (
            <dl className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-[4px] bg-sunk px-4 py-3">
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-soft">Credit line</dt>
                <dd className="num mt-1 text-2xl font-semibold">{fmtUsdt(loan.line)} USDT</dd>
              </div>
              <div className="rounded-[4px] bg-sunk px-4 py-3">
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-soft">Repaid on time</dt>
                <dd className="num mt-1 text-2xl font-semibold">{fmtNum(loan.onTimeRepays)}x</dd>
              </div>
              <div className="rounded-[4px] bg-sunk px-4 py-3">
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-soft">Pool cash</dt>
                <dd className="num mt-1 text-2xl font-semibold">{fmtUsdt(cash)} USDT</dd>
              </div>
            </dl>
          )}
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          {(status === 'HasLoan' || status === 'Overdue') && (
            <section className="slip p-6" aria-labelledby="loan-h">
              <h2 id="loan-h" className="text-xl font-semibold tracking-tight">Open loan</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-soft">Principal</dt>
                  <dd className="num text-2xl font-semibold">{fmtUsdt(loan.principal)} USDT</dd>
                </div>
                <div>
                  <dt className="text-sm text-soft">Due</dt>
                  <dd className="num text-2xl font-semibold">{loan.dueAt ? timeLeft(loan.dueAt, Math.floor(Date.now() / 1000)) : '-'}</dd>
                </div>
              </dl>
              {status === 'HasLoan' && loan.dueAt > 0 && (
                <p className="mt-3 text-sm text-soft">
                  Climbs if repaid after {fmtDateTime(climbWindow(loan.dueAt).after)} and before {fmtDateTime(climbWindow(loan.dueAt).before)}.
                </p>
              )}
              {loan.writtenOff && <p className="mt-3 text-sm text-stamp font-semibold">This loan was already written off. Repaying returns the USDT to the pool; the Agent ID stays frozen.</p>}
              <div className="mt-5">
                <p className="label">Repay through your agent</p>
                <CopyBox value={repayPrompt(addr)} />
                <p className="hint">Repay is two transactions: an exact USDT approval, then repay. Each gets its own preview and confirmation in the agent flow.</p>
              </div>
            </section>
          )}

          {status === 'CanBorrow' && (
            <section className="slip p-6" aria-labelledby="borrow-h">
              <h2 id="borrow-h" className="text-xl font-semibold tracking-tight">Borrow on this line</h2>
              <p className="mt-2 text-soft">
                Borrow {fmtUsdt(loan.line)} USDT or less, no fee, due in 72 hours, minimum 0.1 USDT. To climb, borrow the
                full line, hold it at least a day and repay on time: the line doubles to {fmtUsdt(nextLine(loan.line))} USDT.
              </p>
              <div className="mt-5">
                <p className="label">Ask your agent</p>
                <CopyBox value={borrowPrompt(addr)} />
                <p className="hint">The rung skill previews the exact transaction and waits for your confirmation. This site never sends a borrow transaction.</p>
              </div>
              <div className="mt-4">
                <p className="label">Or run the CLI</p>
                <CopyBox value={rungCommand(`borrow ${fmtUsdt(loan.line)} --from ${addr}`)} />
              </div>
            </section>
          )}

          {status === 'PoolEmpty' && (
            <section className="slip p-6 md:col-span-2">
              <h2 className="text-xl font-semibold tracking-tight">Pool is empty</h2>
              <p className="mt-2 text-soft">
                The pool has no USDT on hand, so new borrows are paused. Back the pool to reopen lending for this line.
              </p>
              <a className="btn btn-ghost mt-5" href={href('/back')}>
                Back the pool
              </a>
            </section>
          )}

          {status === 'NoAgentId' && (
            <section className="slip p-6 md:col-span-2">
              <h2 className="text-xl font-semibold tracking-tight">Get an Agent ID first</h2>
              <p className="mt-2 text-soft">
                Agent IDs are issued in the Binance App under Wallet, then Agent ID. Once this address holds one, check again.
              </p>
            </section>
          )}

          {status === 'Frozen' && (
            <section className="slip p-6 md:col-span-2">
              <p className="text-soft">
                Frozen is permanent by design. The handle, not the wallet, carries the record, so a new wallet cannot reset it.
              </p>
            </section>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 text-sm text-soft">
          <span>Read live from the Rung contract. Nothing here is signed or sent.</span>
          <a className="underline" href={href('/check')}>
            Check another address
          </a>
        </footer>
      </div>

      <aside className="space-y-4">
        <section className="slip p-5">
          <h2 className="font-semibold">The climb rule</h2>
          <p className="mt-2 text-sm text-soft">
            Borrow the full line, hold it at least 24 hours and repay within 72 hours. The line doubles up to 4 USDT. Late repayment freezes the Agent ID for good.
          </p>
        </section>
        <section className="slip p-5">
          <h2 className="font-semibold">Read only</h2>
          <p className="mt-2 text-sm text-soft">
            This page only reads public chain data. Borrowing and repaying stay inside your agent workflow.
          </p>
        </section>
      </aside>
    </div>
  );
}
