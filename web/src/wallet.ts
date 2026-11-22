import { useSyncExternalStore } from 'react';
import { createWalletClient, custom, type Address } from 'viem';
import { chain, client } from './chain.ts';
import { CHAIN_ID } from './config.ts';

type Eip1193 = {
  request(a: { method: string; params?: unknown }): Promise<unknown>;
  on?(event: string, fn: (...args: unknown[]) => void): void;
};
declare global {
  interface Window {
    ethereum?: Eip1193;
  }
}

type State = { account?: Address; chainId?: number };
let state: State = {};
const subs = new Set<() => void>();
const set = (next: State) => {
  state = next;
  subs.forEach((f) => f());
};

const eth = () => window.ethereum;
export const hasWallet = () => Boolean(eth());

async function refresh(prompt: boolean) {
  const e = eth();
  if (!e) return;
  const accounts = (await e.request({ method: prompt ? 'eth_requestAccounts' : 'eth_accounts' })) as Address[];
  const id = Number(await e.request({ method: 'eth_chainId' }));
  set({ account: accounts[0], chainId: id });
}

if (typeof window !== 'undefined' && window.ethereum) {
  void refresh(false).catch(() => undefined);
  window.ethereum.on?.('accountsChanged', () => void refresh(false).catch(() => undefined));
  window.ethereum.on?.('chainChanged', () => void refresh(false).catch(() => undefined));
}

export const connect = () => refresh(true);

export async function disconnect() {
  try {
    await eth()?.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] });
  } catch {
    /* some wallets do not support revoke */
  }
  set({});
}

export function useWallet() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
  );
}

export function walletClient() {
  const e = eth();
  if (!e) throw new Error('No browser wallet found. Install MetaMask or the Binance Web3 Wallet extension.');
  if (!state.account) throw new Error('No wallet account selected.');
  return createWalletClient({ account: state.account, chain, transport: custom(e) });
}

export async function ensureChain() {
  if (state.chainId === CHAIN_ID) return;
  const w = walletClient();
  try {
    await w.switchChain({ id: CHAIN_ID });
  } catch (err) {
    if ((err as { code?: number }).code !== 4902) throw err;
    await w.addChain({ chain });
    await w.switchChain({ id: CHAIN_ID });
  }
  await refresh(false);
}

export { client };
