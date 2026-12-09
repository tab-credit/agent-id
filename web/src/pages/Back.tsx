import { useState } from 'react';
import { encodeFunctionData, formatUnits, type Address } from 'viem';
import { RUNG } from '../config.ts';
import { client, type Hex } from '../chain.ts';
import { loadBack } from '../data.ts';
import { connect, disconnect, ensureChain, useWallet, walletClient } from '../wallet.ts';
import { fmtDateTime, fmtUsdt, isAddr, lockedMessage, lockedUntilFromError, parseAmount, timeLeft } from '../lib.ts';
import { erc20Abi, rungAbi } from '../abi.ts';
import { useLoad } from '../hooks.ts';
import { CardSkeleton, ErrorBox, ExplorerLink, StatStrip } from '../ui.tsx';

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
        setNotice({ tone: 'ok', text: kind === 'approve' ? 'Approved exactly that amount.' : kind === 'fund' ? 'Supplied to the pool.' : 'Withdrew from the pool.', hash });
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
  const needsApproval = Boolean(pool && parsed && pool.allowance < parsed);

  const approve = async () => {
    if (!wallet.account || !rung || !parsed || !pool) return;
    setBusy('approve');
    setNotice(null);
    try {
      await ensureChain();
      const hash = await walletClient().writeContract({ address: pool.usdt, abi: erc20Abi, functionName: 'approve', args: [rung, parsed] });
      setNotice({ tone: 'ok', text: 'Approve sent. Waiting for confirmation.', hash });
      const r = await client.waitForTransactionReceipt({ hash });
      if (r.status !== 'success') throw new Error('Approve reverted.');
      setNotice({ tone: 'ok', text: 'Approved exactly that amount.', hash });
      setReloadKey((k) => k + 1);
    } catch (e) {
      setNotice({ tone: 'err', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy('');
    }
  };

  const supply = async () => {
    if (!wallet.account || !rung || !parsed) return;
    await run('fund', () => walletClient().writeContract({ address: rung, abi: rungAbi, functionName: 'fund', args: [parsed] }));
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
    <div className="space-y-6 py-6 md:py-8">
      <header>
        <h1 className="text-xl">Supply USDT</h1>
        <p className="mt-1 text-sm text-mute">Supplied USDT funds Agent ID tabs. Shares are priced on the pool's net asset value.</p>
      </header>

      {!rung ? (
        <ErrorBox message="No Tab contract is configured for this build." />
      ) : (
        <>
          <PoolStats reloadKey={reloadKey} />
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            <section className="panel p-5 md:p-6 lg:col-span-7" aria-labelledby="supply-h">
              <h2 id="supply-h" className="text-lg">Supply</h2>
              {!wallet.account ? (
                <div className="mt-4 space-y-4">
                  <p className="text-sm text-mute">Connect a wallet on BNB Chain to supply USDT.</p>
                  <button className="btn" onClick={() => void connect()}>Connect wallet on BNB Chain</button>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <p className="label">
                    Connected <span className="[overflow-wrap:anywhere]">{wallet.account}</span>
                  </p>
                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="amt" className="label">Amount (USDT)</label>
                      {pool && <span className="label">Balance {fmtUsdt(pool.balance)} {pool.symbol}</span>}
                    </div>
                    <div className="relative mt-1">
                      <input
                        id="amt"
                        className="field !pr-16"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                      <button
                        type="button"
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[6px] bg-raised px-2 py-1 text-xs font-semibold text-accent disabled:opacity-40"
                        disabled={!pool || pool.balance === 0n}
                        onClick={() => pool && setAmount(formatUnits(pool.balance, pool.decimals))}
                      >
                        MAX
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <button className="btn btn-ghost" disabled={Boolean(busy) || !parsed || !needsApproval} onClick={() => void approve()}>
                      {busy === 'approve' ? 'Approving...' : '1. Approve exact amount'}
                    </button>
                    <button className="btn" disabled={Boolean(busy) || !parsed || needsApproval} onClick={() => void supply()}>
                      {busy === 'fund' ? 'Supplying...' : `2. Supply ${amount || '0'} USDT`}
                    </button>
                  </div>
                  {notice && (
                    <p className={`text-sm font-medium [overflow-wrap:anywhere] ${notice.tone === 'ok' ? 'text-good' : 'text-bad'}`} role="status">
                      {notice.text}
                      {notice.hash && <> <ExplorerLink kind="tx" value={notice.hash} /></>}
                    </p>
                  )}
                  <button className="link text-xs" onClick={() => void disconnect()}>Disconnect</button>
                </div>
              )}
              <ul className="mt-6 space-y-2 border-t border-line pt-4 text-sm text-mute">
                <li>Approve is exact, never unlimited. Supplying sends USDT to the Tab contract and mints shares at the current NAV price.</li>
                <li>Every supply locks your withdrawals for 72 hours.</li>
                <li className="text-warn">Supplied USDT funds loans; defaults reduce the pool. No yield.</li>
              </ul>
            </section>

            <div className="space-y-6 lg:col-span-5">
              <Position account={wallet.account} busy={busy} onWithdraw={withdraw} reloadKey={reloadKey} />
              <section className="panel p-5">
                <h3 className="text-base">Borrowing lives in the agent</h3>
                <p className="mt-2 text-sm text-mute">
                  Agents open and settle tabs through the tab skill and the Binance Agentic Wallet, with a preview and an
                  explicit confirmation each time. This page never sends a borrow or repay transaction.
                </p>
              </section>
            </div>
          </div>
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
    <StatStrip
      items={[
        { label: 'Pool liquidity (USDT)', value: fmtUsdt(d.cash) },
        { label: 'Out in loans (USDT)', value: fmtUsdt(d.outstanding) },
        { label: 'Pool value (USDT)', value: fmtUsdt(d.nav) },
        { label: 'Share price (USDT)', value: d.totalShares > 0n ? fmtUsdt((d.nav * 10n ** 18n) / d.totalShares) : '1', sub: <span className="label">{fmtUsdt(d.totalShares)} shares</span> },
      ]}
    />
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
    <section className="panel p-5">
      <h3 className="text-base">Your position</h3>
      {!account ? (
        <p className="mt-2 text-sm text-mute">Connect to see your shares and their NAV value.</p>
      ) : error ? (
        <div className="mt-2"><ErrorBox message={error} onRetry={reload} /></div>
      ) : !data ? (
        <div className="mt-2"><CardSkeleton rows={2} /></div>
      ) : data.shares === 0n ? (
        <p className="mt-2 text-sm text-mute">No shares yet. The first supply mints at 1:1.</p>
      ) : (
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-mute">Shares</dt><dd className="font-medium">{fmtUsdt(data.shares)} shares</dd></div>
          <div className="flex justify-between"><dt className="text-mute">Value</dt><dd className="font-medium">{fmtUsdt(data.value)} USDT</dd></div>
          <div className="flex justify-between gap-4">
            <dt className="text-mute">Withdraw unlocks</dt>
            <dd className="text-right font-medium">{data.now < data.locked ? `${timeLeft(data.locked, data.now)} · ${fmtDateTime(data.locked)}` : 'now'}</dd>
          </div>
          {data.now >= data.locked && data.shares > 0n && (
            <button className="btn btn-ghost mt-2 w-full" disabled={Boolean(busy)} onClick={() => void onWithdraw(data.shares)}>
              {busy === 'withdraw' ? 'Withdrawing...' : 'Withdraw all shares'}
            </button>
          )}
          <p className="label pt-2">Withdraw burns shares for their NAV value in USDT, paid from pool cash. Every supply re-locks withdrawals for 72 hours.</p>
        </dl>
      )}
    </section>
  );
}
