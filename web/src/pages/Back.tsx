import { useState } from 'react';
import { encodeFunctionData, type Address } from 'viem';
import { RUNG } from '../config.ts';
import { client, type Hex } from '../chain.ts';
import { loadBack } from '../data.ts';
import { connect, disconnect, ensureChain, useWallet, walletClient } from '../wallet.ts';
import { fmtDateTime, fmtUsdt, isAddr, lockedMessage, lockedUntilFromError, parseAmount, timeLeft } from '../lib.ts';
import { erc20Abi, rungAbi } from '../abi.ts';
import { useLoad } from '../hooks.ts';
import { CardSkeleton, ErrorBox, ExplorerLink, Stamp, Stat } from '../ui.tsx';

export function Back() {
  const wallet = useWallet();
  const [reloadKey, setReloadKey] = useState(0);
  const { data: pool } = useLoad(() => loadBack(wallet.account as Address), [wallet.account, reloadKey], Boolean(wallet.account && isAddr(wallet.account)));
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState<'' | 'approve' | 'fund' | 'withdraw'>('');
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string; hash?: Hex } | null>(null);

  const rung = RUNG as Address | undefined;

  const run = async (kind: 'approve' | 'fund' | 'withdraw', fn: () => Promise<Hex>, replay?: { to: Address; data: Hex }) => {
    if (!wallet.account || !rung) return;
    setBusy(kind);
    setNotice(null);
    try {
      await ensureChain();
      const hash = await fn();
      setNotice({ tone: 'ok', text: 'Sent. Waiting for confirmation.', hash });
      const r = await client.waitForTransactionReceipt({ hash });
      if (r.status === 'success') {
        setNotice({ tone: 'ok', text: kind === 'approve' ? 'Approved exactly that amount.' : kind === 'fund' ? 'Backed the pool.' : 'Withdrew from the pool.', hash });
        setAmount('');
        setReloadKey((k) => k + 1);
      } else {
        let text = 'The transaction reverted.';
        if (replay) {
          try {
            await client.call({ to: replay.to, data: replay.data, account: wallet.account });
          } catch (e2) {
            const until = lockedUntilFromError(e2);
            if (until !== undefined) text = lockedMessage(until);
          }
        }
        setNotice({ tone: 'err', text, hash });
      }
    } catch (e) {
      const until = lockedUntilFromError(e);
      setNotice({ tone: 'err', text: until !== undefined ? lockedMessage(until) : e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy('');
    }
  };

  const parsed = pool ? parseAmount(amount, pool.decimals) : undefined;

  const approveThenFund = async () => {
    if (!wallet.account || !rung || !parsed) return;
    await ensureChain();
    const wc = walletClient();
    const allowance = pool!.allowance;
    if (allowance < parsed) {
      setBusy('approve');
      setNotice({ tone: 'ok', text: 'Approve sent. Confirm in your wallet.' });
      const hash = await wc.writeContract({
        address: pool!.usdt,
        abi: erc20Abi,
        functionName: 'approve',
        args: [rung, parsed],
      });
      setNotice({ tone: 'ok', text: 'Approve sent. Waiting for confirmation.', hash });
      const r = await client.waitForTransactionReceipt({ hash });
      if (r.status !== 'success') throw new Error('Approve reverted.');
      setReloadKey((k) => k + 1);
    }
    await run('fund', () =>
      walletClient().writeContract({
        address: rung,
        abi: rungAbi,
        functionName: 'fund',
        args: [parsed],
      }),
    );
  };

  const withdraw = async (burn: bigint) => {
    if (!rung) return;
    const data = encodeFunctionData({ abi: rungAbi, functionName: 'withdraw', args: [burn] });
    await run(
      'withdraw',
      () =>
        walletClient().writeContract({
          address: rung,
          abi: rungAbi,
          functionName: 'withdraw',
          args: [burn],
        }),
      { to: rung, data },
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-10 py-12">
      <header className="max-w-2xl">
        <Stamp>Back the pool</Stamp>
        <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.03em] md:text-5xl">Lend to the ladder</h1>
        <p className="mt-3 text-soft">
          Backers deposit USDT and receive shares priced on the pool's NAV. The pool funds credit lines for Agent IDs;
          a full line held at least a day and repaid on time doubles the next line. Defaults come out of NAV, so this is real exposure, not a donation.
        </p>
      </header>

      {!rung ? (
        <ErrorBox message="No Rung contract is configured for this build." />
      ) : (
        <>
          <PoolStats reloadKey={reloadKey} />
          <section className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <div className="slip p-6">
              <h2 className="text-xl font-semibold tracking-tight">Fund the pool</h2>
              {!wallet.account ? (
                <div className="mt-4 space-y-4">
                  <p className="text-soft">Connect a wallet on BNB Chain to deposit USDT. This is the only write path on this site.</p>
                  <button className="btn" onClick={() => void connect()}>Connect wallet on BNB Chain</button>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <p className="text-sm text-soft">
                    Connected: <span className="num [overflow-wrap:anywhere]">{wallet.account}</span>
                  </p>
                  <label className="block">
                    <span className="label">Amount (USDT)</span>
                    <input
                      className="field num"
                      inputMode="decimal"
                      placeholder="10"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </label>
                  {pool && (
                    <p className="text-sm text-soft">
                      Balance {fmtUsdt(pool.balance)} {pool.symbol}. Approve is exact, never unlimited.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    <button className="btn" disabled={Boolean(busy) || !parsed} onClick={() => void approveThenFund()}>
                      {busy ? (busy === 'approve' ? 'Approving...' : 'Funding...') : `Fund ${amount || '0'} USDT`}
                    </button>
                    <button className="btn-ghost" onClick={() => void disconnect()}>Disconnect</button>
                  </div>
              {notice && (
                <p className={notice.tone === 'ok' ? 'text-sm font-semibold' : 'text-sm font-semibold text-stamp'} role="status">
                  {notice.text}
                  {notice.hash && <> <ExplorerLink kind="tx" value={notice.hash} /></>}
                </p>
              )}
                  <p className="text-sm text-soft">Funding sends USDT to the Rung contract and mints shares at the current NAV price.</p>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <Position account={wallet.account} busy={busy} onWithdraw={withdraw} reloadKey={reloadKey} />
              <div className="slip p-5">
                <h3 className="font-semibold">Borrowing lives in the agent</h3>
                <p className="mt-2 text-sm text-soft">
                  Agents borrow and repay through the rung skill and the Binance Agentic Wallet, with a preview and an
                  explicit confirmation each time. This page never sends a borrow or repay transaction.
                </p>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function PoolStats({ reloadKey }: { reloadKey: number }) {
  const { data, error, reload } = useLoad(async () => {
    const rung = RUNG as Address;
    const [stats, nav] = await Promise.all([
      client.readContract({ address: rung, abi: rungAbi, functionName: 'poolStats' }),
      client.readContract({ address: rung, abi: rungAbi, functionName: 'nav' }),
    ]);
    return { ...stats, nav };
  }, [reloadKey]);
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <CardSkeleton rows={2} />;
  const d = data as unknown as { cash: bigint; outstanding: bigint; totalShares: bigint; nav: bigint };
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Pool NAV" value={`${fmtUsdt(d.nav)} USDT`} />
      <Stat label="Cash on hand" value={`${fmtUsdt(d.cash)} USDT`} />
      <Stat label="Out in loans" value={`${fmtUsdt(d.outstanding)} USDT`} />
      <Stat label="Total shares" value={`${fmtUsdt(d.totalShares)} shares`} hint={d.totalShares > 0n ? `1 share ≈ ${fmtUsdt((d.nav * 10n ** 18n) / d.totalShares)} USDT NAV` : 'no shares yet'} />
    </div>
  );
}

function Position({
  account,
  busy,
  onWithdraw,
  reloadKey,
}: {
  account?: Address;
  busy: string;
  onWithdraw: (burn: bigint) => Promise<void>;
  reloadKey: number;
}) {
  const { data, error, reload } = useLoad(
    async () => {
      if (!account || !isAddr(account) || !RUNG) return null;
      const rung = RUNG as Address;
      const [shares, value, locked] = await Promise.all([
        client.readContract({ address: rung, abi: rungAbi, functionName: 'shares', args: [account] }),
        client.readContract({ address: rung, abi: rungAbi, functionName: 'valueOf', args: [account] }),
        client.readContract({ address: rung, abi: rungAbi, functionName: 'lockedUntil', args: [account] }),
      ]);
      const head = await client.getBlock();
      return { shares, value, locked: Number(locked), now: Number(head.timestamp) };
    },
    [account, reloadKey],
    Boolean(account),
  );

  return (
    <div className="slip p-5">
      <h3 className="font-semibold">Your position</h3>
      {!account ? (
        <p className="mt-2 text-sm text-soft">Connect to see your shares and their NAV value.</p>
      ) : error ? (
        <div className="mt-2"><ErrorBox message={error} onRetry={reload} /></div>
      ) : !data ? (
        <div className="mt-2"><CardSkeleton rows={2} /></div>
      ) : data.shares === 0n ? (
        <p className="mt-2 text-sm text-soft">No shares yet. The first fund mints at 1:1.</p>
      ) : (
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-soft">Shares</dt><dd className="num font-semibold">{fmtUsdt(data.shares)} shares</dd></div>
          <div className="flex justify-between"><dt className="text-soft">Value</dt><dd className="num font-semibold">{fmtUsdt(data.value)} USDT</dd></div>
          <div className="flex justify-between">
            <dt className="text-soft">Withdraw unlocks</dt>
            <dd className="num font-semibold">
              {data.now < data.locked ? `${timeLeft(data.locked, data.now)} · ${fmtDateTime(data.locked)}` : 'now'}
            </dd>
          </div>
          {data.now >= data.locked && data.shares > 0n && (
            <button className="btn btn-ghost mt-2 w-full" disabled={Boolean(busy)} onClick={() => void onWithdraw(data.shares)}>
              {busy === 'withdraw' ? 'Withdrawing...' : 'Withdraw all shares'}
            </button>
          )}
          <p className="text-xs text-soft">Withdraw burns shares for their NAV value in USDT, paid from pool cash. Every fund re-locks withdrawals for 72 hours.</p>
        </div>
      )}
    </div>
  );
}
