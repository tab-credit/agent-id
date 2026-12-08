import { useState } from 'react';
import type { Address } from 'viem';
import { rungAbi } from './abi.ts';
import { client, type Hex } from './chain.ts';
import { HAS_BRIEF, RUNG } from './config.ts';
import { message } from './hooks.ts';
import { fmtNum, JOIN_GOAL, joinErrorText, joinPrompt } from './lib.ts';
import { CopyBox, ExplorerLink } from './ui.tsx';
import { connect, ensureChain, hasWallet, walletClient } from './wallet.ts';

/** One bar per Agent ID up to the goal, filled by the live distinctHandles() count. */
function Meter({ count }: { count: number | undefined }) {
  return (
    <div>
      <p className="flex items-baseline gap-2">
        <span className="num text-4xl font-semibold tracking-tight">
          {count === undefined ? '..' : fmtNum(count)} / {JOIN_GOAL}
        </span>
        <span className="text-sm text-soft">Agent IDs on Rung</span>
      </p>
      <div
        className="mt-3 grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1"
        role="meter"
        aria-label="Agent IDs on Rung"
        aria-valuemin={0}
        aria-valuemax={JOIN_GOAL}
        aria-valuenow={Math.min(count ?? 0, JOIN_GOAL)}
      >
        {Array.from({ length: JOIN_GOAL }, (_, i) => (
          <span key={i} className={`h-5 rounded-[2px] ${i < (count ?? 0) ? 'bg-good' : 'bg-sunk shadow-[inset_0_0_0_1px_var(--color-rule)]'}`} />
        ))}
      </div>
    </div>
  );
}

export function Join({ count, onJoined }: { count: number | undefined; onJoined: () => void }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string; hash?: Hex }>();

  const join = async () => {
    const address = RUNG as Address;
    setBusy(true);
    setNotice(undefined);
    try {
      if (!hasWallet()) throw new Error('No browser wallet here. Ask your agent with the line below.');
      await connect();
      await ensureChain();
      const w = walletClient();
      // simulate first, so a refusal is explained before the wallet asks for anything
      await client.simulateContract({ address, abi: rungAbi, functionName: 'join', account: w.account });
      const hash = await w.writeContract({ address, abi: rungAbi, functionName: 'join' });
      setNotice({ ok: true, text: 'Sent. Waiting for confirmation.', hash });
      const r = await client.waitForTransactionReceipt({ hash });
      if (r.status !== 'success') return setNotice({ ok: false, text: 'The transaction reverted.', hash });
      setNotice({ ok: true, text: 'Joined. Your Agent ID is on Rung.', hash });
      onJoined();
    } catch (e) {
      setNotice({ ok: false, text: joinErrorText(e) ?? message(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="slip p-5 md:p-6" aria-labelledby="join-h">
      <h2 id="join-h" className="text-2xl font-bold tracking-tight">
        Join free
      </h2>
      <p className="mt-1 text-soft">Put your Agent ID on Rung for gas only. No funds move, no debt, once per Agent ID.</p>
      <div className="mt-5">
        <Meter count={count} />
      </div>
      <button type="button" className="btn mt-5" onClick={() => void join()} disabled={busy}>
        {busy ? 'Joining...' : 'Join Rung'}
      </button>
      {notice && (
        <p role="status" className={`mt-3 text-sm font-semibold [overflow-wrap:anywhere] ${notice.ok ? 'text-good' : 'text-stamp'}`}>
          {notice.text} {notice.hash && <ExplorerLink kind="tx" value={notice.hash} />}
        </p>
      )}
      <div className="mt-5">
        <p className="label">Agent ID in your Agentic Wallet? Tell your agent</p>
        <CopyBox value={joinPrompt} />
        {HAS_BRIEF && (
          <p className="hint">
            Exact wallet commands for join, borrow and repay:{' '}
            <a className="underline" href="agent-brief.txt">
              agent-brief.txt
            </a>
          </p>
        )}
      </div>
    </section>
  );
}
