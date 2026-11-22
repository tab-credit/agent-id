import { useLoad } from '../hooks.ts';
import { isAddr } from '../lib.ts';
import { borrowPrompt, climbWindow, fmtDateTime, fmtUsdt, fmtNum, nextLine, repayPrompt, rungCommand, STATUS_LABEL, STATUS_TEXT, timeLeft } from '../lib.ts';
import { loadCheck } from '../data.ts';
import type { Address } from '../chain.ts';
import { CardSkeleton, CopyBox, Empty, ErrorBox, Stamp } from '../ui.tsx';
import { WalletCheck } from '../check.tsx';
import { href } from '../route.ts';

export function Check({ addr }: { addr: string }) {
  if (!addr) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <WalletCheck path="/check" addr="" label="Your Agentic Wallet address" />
      </div>
    );
  }
  if (!isAddr(addr)) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <ErrorBox message={`"${addr}" is not a wallet address. It starts with 0x and has 40 more characters.`} />
        <div className="mt-6">
          <WalletCheck path="/check" addr="" label="Try another address" />
        </div>
      </div>
    );
  }
  return <Result addr={addr as Address} />;
}

function Result({ addr }: { addr: Address }) {
  const { data, error, loading, reload } = useLoad(() => loadCheck(addr), [addr]);

  if (error) return <div className="py-16"><ErrorBox message={error} onRetry={reload} /></div>;
  if (loading && !data) return <div className="py-16"><CardSkeleton rows={5} /></div>;
  if (!data) return <div className="py-16"><Empty>Nothing to show.</Empty></div>;

  const { status, loan, handle, cash } = data;
  const name = handle ? `${handle}.ai` : short(addr);

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-12">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-soft">Credit check</p>
          <h1 className="mt-1 text-4xl font-extrabold tracking-[-0.03em] md:text-5xl">{name}</h1>
          <p className="num mt-2 text-sm text-soft">{addr}</p>
        </div>
        <Stamp tone={status === 'Frozen' || status === 'Overdue' ? 'red' : status === 'CanBorrow' ? 'plain' : 'ink'}>
          {STATUS_LABEL[status]}
        </Stamp>
      </header>

      <p className="slip p-5 text-soft">{STATUS_TEXT[status]}</p>

      {status !== 'NoAgentId' && (
        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="slip p-4">
            <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-soft">Credit line</dt>
            <dd className="num mt-1 text-2xl font-semibold">{fmtUsdt(loan.line)} USDT</dd>
          </div>
          <div className="slip p-4">
            <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-soft">Repaid on time</dt>
            <dd className="num mt-1 text-2xl font-semibold">{fmtNum(loan.onTimeRepays)}x</dd>
          </div>
          <div className="slip p-4">
            <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-soft">Pool cash</dt>
            <dd className="num mt-1 text-2xl font-semibold">{fmtUsdt(cash)} USDT</dd>
          </div>
        </dl>
      )}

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

      {status === 'NoAgentId' && (
        <section className="slip p-6">
          <h2 className="text-xl font-semibold tracking-tight">Get an Agent ID first</h2>
          <p className="mt-2 text-soft">
            Agent IDs are issued in the Binance App under Wallet, then Agent ID. Once this address holds one, check again.
          </p>
        </section>
      )}

      {status === 'Frozen' && (
        <section className="slip p-6">
          <p className="text-soft">
            Frozen is permanent by design. The handle, not the wallet, carries the record, so a new wallet cannot reset it.
          </p>
        </section>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3 text-sm text-soft">
        <span>Read live from the Rung contract. Nothing here is signed or sent.</span>
        <a className="underline" href={href('/check')}>Check another address</a>
      </footer>
    </div>
  );
}

const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;
