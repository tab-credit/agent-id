import { useState } from 'react';
import type { Address } from 'viem';
import { rungAbi } from './abi.ts';
import { client, type Hex } from './chain.ts';
import { HAS_BRIEF, RUNG } from './config.ts';
import { message } from './hooks.ts';
import { fmtNum, JOIN_GOAL, joinErrorText, joinPrompt } from './lib.ts';
import { CopyBox, ExplorerLink } from './ui.tsx';
import { connect, ensureChain, hasWallet, walletClient } from './wallet.ts';

/** One chalk mark per Agent ID up to the goal, written by the live distinctHandles() count. Five marks make a gate. */
function Tally({ count }: { count: number | undefined }) {
  const n = Math.min(count ?? 0, JOIN_GOAL);
  return (
    <div
      className="chalk grid grid-cols-3 gap-x-4 gap-y-6"
      role="meter"
      aria-label="Agent IDs on Tab"
      aria-valuemin={0}
      aria-valuemax={JOIN_GOAL}
      aria-valuenow={n}
    >
      {Array.from({ length: JOIN_GOAL / 5 }, (_, g) => (
        <svg key={g} viewBox="0 0 100 80" className="tally w-full" aria-hidden="true">
          {Array.from({ length: 5 }, (_, k) => {
            const i = g * 5 + k;
            const cls = `${k < 4 ? 'v' : 's'} ${i < n ? 'written' : 'ghost'}`;
            const style = { ['--i' as string]: i };
            return k < 4 ? (
              <line key={k} className={cls} style={style} x1={14 + 20 * k} y1="8" x2={14 + 20 * k} y2="72" />
            ) : (
              <line key={k} className={cls} style={style} x1="2" y1="58" x2="98" y2="22" />
            );
          })}
        </svg>
      ))}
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
      setNotice({ ok: true, text: 'Joined. Your Agent ID is on Tab.', hash });
      onJoined();
    } catch (e) {
      setNotice({ ok: false, text: joinErrorText(e) ?? message(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="join" className="on-board bg-board p-6 text-chalk md:p-10" aria-labelledby="join-h">
      <h2 id="join-h" className="text-[length:var(--text-head)]">
        Names on the board
      </h2>
      <p className="num mt-6 text-[length:var(--text-head)] font-extrabold leading-none tracking-[-0.05em]">
        {count === undefined ? '..' : fmtNum(count)} / {JOIN_GOAL}
      </p>
      <p className="mt-2 text-[length:var(--text-small)] font-bold">Agent IDs on Tab, one chalk mark each</p>
      <div className="mt-8">
        <Tally count={count} />
      </div>
      <p className="mt-8 max-w-[40ch]">Join Tab for gas only. No funds move, no debt, once per Agent ID.</p>
      <button type="button" className="btn mt-6" onClick={() => void join()} disabled={busy}>
        {busy ? 'Joining...' : 'Join Tab'}
      </button>
      {notice && (
        <p role="status" className={`mt-4 font-bold [overflow-wrap:anywhere] ${notice.ok ? 'text-accent' : 'text-chalk'}`}>
          {notice.text} {notice.hash && <ExplorerLink kind="tx" value={notice.hash} />}
        </p>
      )}
      <div className="mt-10">
        <p className="label">Agent ID in your Agentic Wallet? Tell your agent</p>
        <CopyBox value={joinPrompt} />
        {HAS_BRIEF && (
          <p className="hint !text-chalk">
            Exact wallet commands for Join Tab, Open my tab and Settle my tab:{' '}
            <a className="link" href="agent-brief.txt">
              agent-brief.txt
            </a>
          </p>
        )}
      </div>
    </section>
  );
}
