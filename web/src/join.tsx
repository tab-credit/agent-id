import { useState } from 'react';
import type { Address } from 'viem';
import { rungAbi } from './abi.ts';
import { client, type Hex } from './chain.ts';
import { RUNG } from './config.ts';
import { message } from './hooks.ts';
import { joinErrorText } from './lib.ts';
import { connect, ensureChain, hasWallet, walletClient } from './wallet.ts';

export type JoinState = ReturnType<typeof useJoin>;

/** The Join Tab transaction: simulated first so a refusal is explained before the wallet asks for anything. */
export function useJoin(onJoined: () => void) {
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

  return { join: () => void join(), busy, notice };
}
