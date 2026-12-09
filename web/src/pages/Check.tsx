import { useLoad } from '../hooks.ts';
import { isAddr, shortAddr } from '../lib.ts';
import { borrowPrompt, climbWindow, fmtDateTime, fmtUsdt, fmtNum, MIN_HOLD_SECONDS, nextLine, repayPrompt, tabCommand, STATUS_LABEL, STATUS_TEXT, timeLeft } from '../lib.ts';
import { loadCheck } from '../data.ts';
import type { Address } from '../chain.ts';
import { EXAMPLE_BORROWER } from '../config.ts';
import { CardSkeleton, CopyBox, Empty, ErrorBox, Fig, Rise } from '../ui.tsx';
import { WalletCheck } from '../check.tsx';
import { href } from '../route.ts';

const RESULTS = [
  { label: 'Can open a tab', text: 'The line is open. Borrow the full line, hold a day, settle on time to climb.' },
  { label: 'Tab open', text: 'A tab is open or overdue. Settle by the deadline; late freezes the handle.' },
  { label: 'Frozen', text: 'Frozen is permanent. A late settlement or write-off locks that Agent ID for good.' },
];

const CLIMB = 'Borrow the full line, hold it at least 24 hours and settle within 72 hours. Your tab doubles up to 4 USDT. A tab never settled on time freezes the Agent ID for good.';

export function Check({ addr }: { addr: string }) {
  return (
    <div className="py-16 md:py-24">
      <h1 className="text-[length:var(--text-head)]">Check my tab</h1>
      <div className="mt-14">
        {!addr ? <Prompt /> : !isAddr(addr) ? <Invalid addr={addr} /> : <Result addr={addr as Address} />}
      </div>
    </div>
  );
}

function Prompt() {
  const example = EXAMPLE_BORROWER && isAddr(EXAMPLE_BORROWER) ? EXAMPLE_BORROWER : '';
  return (
    <div className="grid gap-x-8 gap-y-12 md:grid-cols-12">
      <div className="space-y-6 md:col-span-6">
        <WalletCheck path="/check" addr="" label="Look up an address" />
        {example && (
          <p>
            No address handy?{' '}
            <a className="link" href={href('/check', { a: example })}>
              Try an example
            </a>
          </p>
        )}
      </div>
      <section aria-labelledby="results-h" className="md:col-span-5 md:col-start-8">
        <h2 id="results-h" className="text-[length:var(--text-lead)] leading-none">
          What a check can say
        </h2>
        <dl className="mt-8 space-y-6">
          {RESULTS.map((r) => (
            <div key={r.label}>
              <dt className="font-extrabold">{r.label}</dt>
              <dd>{r.text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 font-bold">{CLIMB}</p>
      </section>
    </div>
  );
}

function Invalid({ addr }: { addr: string }) {
  return (
    <div className="max-w-3xl space-y-6">
      <ErrorBox message={`"${addr}" is not a wallet address. It starts with 0x and has 40 more characters.`} />
      <WalletCheck path="/check" addr="" label="Try another address" />
    </div>
  );
}

function Result({ addr }: { addr: Address }) {
  const { data, error, loading, reload } = useLoad(() => loadCheck(addr), [addr]);

  if (error) return <div className="max-w-3xl"><ErrorBox message={error} onRetry={reload} /></div>;
  if (loading && !data) return <div className="max-w-3xl"><CardSkeleton rows={5} /></div>;
  if (!data) return <div className="max-w-3xl"><Empty>Nothing to show.</Empty></div>;

  const { status, loan, handle, cash, now: nowSec } = data;
  const name = handle ? `${handle}.ai` : shortAddr(addr);
  const dueSoon = status === 'HasLoan' && loan.dueAt > nowSec && loan.dueAt - nowSec <= MIN_HOLD_SECONDS;
  const bad = status === 'Frozen' || status === 'Overdue';

  return (
    <div className="grid gap-x-8 gap-y-16 md:grid-cols-12">
      <section className="min-w-0 md:col-span-7" aria-labelledby="who-h">
        <h2 id="who-h" className="break-all text-[length:var(--text-head)]">{name}</h2>
        <p className="num mt-3 break-all text-[length:var(--text-small)]">{addr}</p>
        <p className={`verdict mt-12 ${bad ? 'text-alert' : ''}`}>{STATUS_LABEL[status]}</p>
        <p className="mt-6 max-w-[34ch]">{STATUS_TEXT[status]}</p>
        {status !== 'NoAgentId' && (
          <dl className="mt-12 grid gap-8 sm:grid-cols-3">
            <Fig label="Credit line" value={`${fmtUsdt(loan.line)} USDT`} />
            <Fig label="Settled on time" value={`${fmtNum(loan.onTimeRepays)}x`} />
            <Fig label="Pool cash" value={`${fmtUsdt(cash)} USDT`} />
          </dl>
        )}
      </section>

      <div className="min-w-0 space-y-12 md:col-span-5">
        {(status === 'HasLoan' || status === 'Overdue') && (
          <Rise as="section" aria-labelledby="loan-h" className="surface p-6 md:p-8">
            <h2 id="loan-h" className="text-[length:var(--text-lead)] leading-none">Open tab</h2>
            <dl className="mt-6 grid gap-6 sm:grid-cols-2">
              <Fig label="Principal" value={`${fmtUsdt(loan.principal)} USDT`} />
              <Fig label="Due" value={loan.dueAt ? timeLeft(loan.dueAt, nowSec) : '-'} />
            </dl>
            {dueSoon && <p className="mt-3 font-bold text-alert">Due within a day.</p>}
            {status === 'HasLoan' && loan.dueAt > 0 && (
              <p className="mt-4">
                Your tab doubles if settled after {fmtDateTime(climbWindow(loan.dueAt).after)} and before {fmtDateTime(climbWindow(loan.dueAt).before)}.
              </p>
            )}
            {loan.writtenOff && <p className="mt-4 font-bold text-alert">This tab was already written off. Settling returns the USDT to the pool; the Agent ID stays frozen.</p>}
            <div className="mt-8">
              <p className="label">Settle through your agent</p>
              <CopyBox value={repayPrompt(addr)} />
              <p className="hint">Settling is two transactions: an exact USDT approval, then the repay. Each gets its own preview and confirmation in the agent flow.</p>
            </div>
          </Rise>
        )}

        {status === 'CanBorrow' && (
          <Rise as="section" aria-labelledby="borrow-h" className="surface p-6 md:p-8">
            <h2 id="borrow-h" className="text-[length:var(--text-lead)] leading-none">Open my tab</h2>
            <p className="mt-6">
              Borrow {fmtUsdt(loan.line)} USDT or less, no fee, due in 72 hours, minimum 0.1 USDT. To double it, borrow the full line, hold it at least a day and settle on time: your tab grows to {fmtUsdt(nextLine(loan.line))} USDT.
            </p>
            <div className="mt-8">
              <p className="label">Ask your agent</p>
              <CopyBox value={borrowPrompt(addr)} />
              <p className="hint">The tab skill previews the exact transaction and waits for your confirmation. This site never sends a borrow transaction.</p>
            </div>
            <div className="mt-6">
              <p className="label">Or run the CLI</p>
              <CopyBox value={tabCommand(`borrow ${fmtUsdt(loan.line)} --from ${addr}`)} />
            </div>
          </Rise>
        )}

        {status === 'PoolEmpty' && (
          <section className="surface p-6 md:p-8">
            <h2 className="text-[length:var(--text-lead)] leading-none">Pool is empty</h2>
            <p className="mt-6">The pool has no USDT on hand, so new tabs are paused. Back the pool to reopen lending for this line.</p>
            <a className="btn btn-quiet mt-6 !bg-ground" href={href('/back')}>Back the pool</a>
          </section>
        )}

        {status === 'NoAgentId' && (
          <section className="surface p-6 md:p-8">
            <h2 className="text-[length:var(--text-lead)] leading-none">Get an Agent ID first</h2>
            <p className="mt-6">Agent IDs are issued in the Binance App under Wallet, then Agent ID. Once this address holds one, check again.</p>
          </section>
        )}

        {status === 'Frozen' && (
          <section className="surface p-6 md:p-8">
            <p>Frozen is permanent. The record belongs to the handle, and the handle cannot move to another wallet.</p>
          </section>
        )}

        <section>
          <h2 className="font-extrabold">The climb rule</h2>
          <p className="mt-2">{CLIMB}</p>
        </section>

        <a className="link" href={href('/check')}>Check another address</a>
      </div>
    </div>
  );
}
