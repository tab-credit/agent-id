import { useState } from 'react';
import type { Hash } from 'viem';
import { handoutAbi } from '../abi.ts';
import { chain, client, type Address } from '../chain.ts';
import { ConnectGate } from '../connect.tsx';
import { HANDOUT } from '../config.ts';
import { loadBoard } from '../data.ts';
import { message, useLoad } from '../hooks.ts';
import { dropState, fmtAmount } from '../lib.ts';
import { href } from '../route.ts';
import { ensureChain, walletClient } from '../wallet.ts';
import { Empty, ErrorBox, ExplorerLink, Ticket, TicketSkeleton } from '../ui.tsx';

type Tx = { status: 'wallet' | 'pending' | 'done' | 'failed'; hash?: Hash; error?: string };

export function Mine() {
  return (
    <div className="pt-8 md:pt-12">
      <h1 className="max-w-[20ch] text-[clamp(2rem,4.4vw,3.5rem)] leading-[1] font-extrabold tracking-[-0.035em] text-balance">My drops.</h1>
      <p className="mt-3 max-w-[52ch] text-xl text-soft">The drops your wallet funded. After a deadline, reclaim returns whatever nobody claimed.</p>
      <div className="mt-10">
        <ConnectGate why="Your wallet address is how Handout finds the drops you created.">{(account) => <List account={account} />}</ConnectGate>
      </div>
    </div>
  );
}

function List({ account }: { account: Address }) {
  const board = useLoad(loadBoard, []);
  const [tx, setTx] = useState<Record<number, Tx>>({});
  const mine = board.data?.drops.filter((d) => d.creator.toLowerCase() === account.toLowerCase()) ?? [];
  const set = (id: number, t: Tx) => setTx((x) => ({ ...x, [id]: t }));

  const reclaim = async (id: number) => {
    set(id, { status: 'wallet' });
    try {
      await ensureChain();
      const w = walletClient();
      const { request } = await client.simulateContract({ account, address: HANDOUT!, abi: handoutAbi, functionName: 'reclaim', args: [BigInt(id)] });
      const hash = await w.writeContract({ ...request, chain });
      set(id, { status: 'pending', hash });
      const r = await client.waitForTransactionReceipt({ hash });
      if (r.status !== 'success') throw new Error('The reclaim transaction reverted.');
      set(id, { status: 'done', hash });
      board.reload();
    } catch (e) {
      set(id, { status: 'failed', error: message(e) });
    }
  };

  return (
    <div className="space-y-8">
      {board.error && !board.data && <ErrorBox message={`Could not read the chain. ${board.error}`} onRetry={board.reload} />}
      {board.loading && !board.data && [0, 1].map((i) => <TicketSkeleton key={i} />)}
      {board.data && mine.length === 0 && (
        <Empty title="This wallet has not funded a drop yet.">
          <a className="font-semibold text-ink underline" href={href('/create')}>
            Fund one
          </a>{' '}
          and it shows up here.
        </Empty>
      )}
      {board.data &&
        mine.map((d, i) => {
          const state = dropState(d, board.data!.now);
          const back = BigInt(d.maxClaims - d.claimed) * d.amountPerClaim;
          const t = tx[d.id];
          return (
            <section key={d.id} className="space-y-3" aria-label={`Drop ${d.id}`}>
              <Ticket drop={d} now={board.data!.now} index={i} />
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {d.reclaimed ? (
                  <p className="text-soft">Reclaimed. The unclaimed rest went back to your wallet.</p>
                ) : state === 'expired' || state === 'exhausted' ? (
                  state === 'exhausted' && back === 0n ? (
                    <p className="text-soft">Every share was claimed. Nothing to reclaim.</p>
                  ) : state === 'expired' ? (
                    <>
                      <button type="button" className="btn" disabled={t?.status === 'wallet' || t?.status === 'pending'} onClick={() => reclaim(d.id)}>
                        Reclaim {fmtAmount(back, d.decimals)} {d.symbol}
                      </button>
                      <p className="text-soft">The deadline has passed. Only you can take back the unclaimed rest.</p>
                    </>
                  ) : null
                ) : (
                  <p className="text-soft">Reclaim opens after the deadline.</p>
                )}
                {t && (
                  <p role="status" className={`text-sm ${t.status === 'failed' ? 'font-semibold text-stamp' : 'text-soft'}`}>
                    {t.status === 'wallet' && 'Confirm in your wallet.'}
                    {t.status === 'pending' && 'Pending on chain.'}
                    {t.status === 'done' && 'Confirmed.'}
                    {t.status === 'failed' && t.error}
                    {t.hash && (
                      <>
                        {' '}
                        <ExplorerLink kind="tx" value={t.hash} />
                      </>
                    )}
                  </p>
                )}
              </div>
            </section>
          );
        })}
    </div>
  );
}
