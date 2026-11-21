import { useState, type ReactNode } from 'react';
import { CHAIN_ID } from './config.ts';
import { message } from './hooks.ts';
import { shortAddr } from './lib.ts';
import { connect, ensureChain, hasWallet, useWallet } from './wallet.ts';
import { chain } from './chain.ts';
import type { Address } from 'viem';

/** Renders children once a browser wallet is connected. Normal EIP-1193 wallets only; no Agentic Wallet pairing here. */
export function ConnectGate({ children, why }: { children: (account: Address, onWrongChain: boolean) => ReactNode; why: string }) {
  const { account, chainId } = useWallet();
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr(undefined);
    try {
      await fn();
    } catch (e) {
      setErr(message(e));
    } finally {
      setBusy(false);
    }
  };
  if (!hasWallet())
    return (
      <div className="slip p-6">
        <p className="text-xl font-semibold tracking-tight">No browser wallet found.</p>
        <p className="mt-2 max-w-prose text-soft">Open this page in a browser with MetaMask or the Binance Web3 Wallet extension. {why}</p>
      </div>
    );
  if (!account)
    return (
      <div className="slip p-6">
        <p className="text-xl font-semibold tracking-tight">Connect your browser wallet.</p>
        <p className="mt-2 max-w-prose text-soft">{why}</p>
        <button type="button" className="btn mt-4" disabled={busy} onClick={() => run(connect)}>
          {busy ? 'Waiting for your wallet...' : 'Connect wallet'}
        </button>
        {err && <p role="alert" className="mt-3 font-semibold text-stamp">{err}</p>}
      </div>
    );
  const wrong = chainId !== CHAIN_ID;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="num text-sm">
          Connected <span className="font-semibold">{shortAddr(account)}</span>
        </p>
        {wrong && (
          <button type="button" className="btn btn-ghost min-h-9 text-sm" disabled={busy} onClick={() => run(ensureChain)}>
            Switch wallet to {chain.name}
          </button>
        )}
      </div>
      {err && <p role="alert" className="mb-4 font-semibold text-stamp">{err}</p>}
      {children(account, wrong)}
    </>
  );
}
