import { useEffect, useMemo, useState } from 'react';
import { parseEventLogs, type Hash } from 'viem';
import { erc20Abi, handoutAbi } from '../abi.ts';
import { chain, client, type Address } from '../chain.ts';
import { ConnectGate } from '../connect.tsx';
import { HANDOUT, NATIVE, PRESET_TOKENS } from '../config.ts';
import { isValidHandles, readToken } from '../data.ts';
import { message, useLoad } from '../hooks.ts';
import { deadlineFromDate, dropSummary, fmtAmount, fmtDate, isAddr, parseAmount, parseHandles } from '../lib.ts';
import { href } from '../route.ts';
import { ensureChain, walletClient } from '../wallet.ts';
import { ExplorerLink, Ticket } from '../ui.tsx';

type Kind = 'BNB' | 'USDT' | 'USDC' | 'custom';
type Step = { key: 'approve' | 'create'; label: string; status: 'todo' | 'wallet' | 'pending' | 'done' | 'failed'; hash?: Hash; note?: string };

const MAX_UINT32 = 4294967295;
const MAX_UINT128 = (1n << 128n) - 1n;

function useDebounced<T>(v: T, ms = 400) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

const stepWord: Record<Step['status'], string> = {
  todo: 'Waiting',
  wallet: 'Confirm in your wallet',
  pending: 'Pending on chain',
  done: 'Confirmed',
  failed: 'Failed',
};

export function Create() {
  return (
    <div className="pt-8 md:pt-12">
      <h1 className="max-w-[20ch] text-[clamp(2rem,4.4vw,3.5rem)] leading-[1] font-extrabold tracking-[-0.035em] text-balance">Fund a drop.</h1>
      <p className="mt-3 max-w-[52ch] text-xl text-soft">Lock tokens once. Each Agent ID holder takes one share, and the unclaimed rest comes back to you after the deadline.</p>
      <div className="mt-10">
        <ConnectGate why="Funding a drop is signed by your own wallet. Handout never touches your keys.">{(account, wrong) => <Form account={account} wrong={wrong} />}</ConnectGate>
      </div>
    </div>
  );
}

function Form({ account, wrong }: { account: Address; wrong: boolean }) {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<Kind>('BNB');
  const [custom, setCustom] = useState('');
  const [perStr, setPerStr] = useState('');
  const [claimsStr, setClaimsStr] = useState('');
  const [handlesText, setHandlesText] = useState('');
  const [date, setDate] = useState('');
  const [steps, setSteps] = useState<Step[]>([]);
  const [error, setError] = useState<string>();
  const [dropId, setDropId] = useState<number>();
  const [busy, setBusy] = useState(false);

  const token: Address | undefined = kind === 'BNB' ? NATIVE : kind === 'custom' ? (isAddr(custom) ? custom : undefined) : PRESET_TOKENS.find((t) => t.label === kind)!.address;
  const info = useLoad(
    async () => (token === NATIVE ? { symbol: 'BNB', decimals: 18, balance: await client.getBalance({ address: account }) } : readToken(token!, account)),
    [token, account, dropId],
    Boolean(token),
  );
  const symbol = info.data?.symbol ?? '';
  const decimals = info.data?.decimals ?? 18;

  const { handles, duplicates } = useMemo(() => parseHandles(handlesText), [handlesText]);
  const dHandles = useDebounced(handles);
  const validity = useLoad(() => isValidHandles(dHandles), [dHandles.join(',')], dHandles.length > 0);
  const badHandles = validity.data && validity.data.length === dHandles.length ? dHandles.filter((_, i) => !validity.data![i]) : [];

  const named = handles.length > 0;
  const claims = named ? handles.length : /^\d+$/.test(claimsStr) ? Number(claimsStr) : 0;
  const per = info.data ? parseAmount(perStr, decimals) : undefined;
  const total = per !== undefined && claims > 0 ? per * BigInt(claims) : undefined;
  const deadline = deadlineFromDate(date);
  const titleBytes = new TextEncoder().encode(title).length;
  const nowSec = Math.floor(Date.now() / 1000);

  const problems: string[] = [];
  if (titleBytes > 80) problems.push(`The title is ${titleBytes} bytes. The limit is 80.`);
  if (kind === 'custom' && custom && !token) problems.push('The token address is not valid.');
  if (token && info.error) problems.push('That address does not look like a token contract.');
  if (perStr && info.data && per === undefined) problems.push(`Amount per claim must be above 0 with at most ${decimals} decimals.`);
  if (per !== undefined && per > MAX_UINT128) problems.push('Amount per claim is too large.');
  if (!named && claimsStr && (claims < 1 || claims > MAX_UINT32)) problems.push('Number of claims must be a whole number from 1.');
  if (handles.length > 500) problems.push('A handle list holds at most 500 handles.');
  if (duplicates.length) problems.push(`Listed twice: ${duplicates.join(', ')}.`);
  if (badHandles.length) problems.push(`Not valid Agent ID handles: ${badHandles.join(', ')}.`);
  if (date && (deadline === undefined || deadline <= nowSec + 300)) problems.push('Pick a deadline after today.');
  if (deadline !== undefined && deadline > nowSec + 365 * 86400) problems.push('A drop can run for at most 365 days.');
  if (total !== undefined && info.data?.balance !== undefined && total > info.data.balance)
    problems.push(`Your balance is ${fmtAmount(info.data.balance, decimals)} ${symbol}, less than the ${fmtAmount(total, decimals)} you lock.`);

  const ready = Boolean(title.trim()) && problems.length === 0 && token && info.data && per !== undefined && total !== undefined && deadline !== undefined && !validity.loading;
  const summary =
    ready && total !== undefined && per !== undefined && deadline !== undefined
      ? dropSummary({ total: fmtAmount(total, decimals), symbol, claims, per: fmtAmount(per, decimals), until: fmtDate(deadline), named })
      : undefined;

  const mark = (key: Step['key'], patch: Partial<Step>) => setSteps((s) => s.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || !token || per === undefined || total === undefined || deadline === undefined) return;
    setBusy(true);
    setError(undefined);
    const erc20 = token !== NATIVE;
    setSteps([...(erc20 ? [{ key: 'approve' as const, label: `Approve exactly ${fmtAmount(total, decimals)} ${symbol}`, status: 'todo' as const }] : []), { key: 'create' as const, label: 'Create the drop', status: 'todo' as const }]);
    let stage: Step['key'] = erc20 ? 'approve' : 'create';
    try {
      await ensureChain();
      const w = walletClient();
      if (erc20) {
        const allowance = await client.readContract({ address: token, abi: erc20Abi, functionName: 'allowance', args: [account, HANDOUT!] });
        if (allowance >= total) mark('approve', { status: 'done', note: 'Already approved' });
        else {
          mark('approve', { status: 'wallet' });
          const hash = await w.writeContract({ account, chain, address: token, abi: erc20Abi, functionName: 'approve', args: [HANDOUT!, total] });
          mark('approve', { status: 'pending', hash });
          const r = await client.waitForTransactionReceipt({ hash });
          if (r.status !== 'success') throw new Error('The approval transaction reverted.');
          mark('approve', { status: 'done' });
        }
      }
      stage = 'create';
      mark('create', { status: 'wallet' });
      const { request } = await client.simulateContract({
        account,
        address: HANDOUT!,
        abi: handoutAbi,
        functionName: 'createDrop',
        args: [token, per, claims, BigInt(deadline), title.trim(), handles],
        value: erc20 ? 0n : total,
      });
      const hash = await w.writeContract(request);
      mark('create', { status: 'pending', hash });
      const r = await client.waitForTransactionReceipt({ hash });
      if (r.status !== 'success') throw new Error('The create transaction reverted.');
      const [log] = parseEventLogs({ abi: handoutAbi, eventName: 'DropCreated', logs: r.logs });
      mark('create', { status: 'done' });
      setDropId(Number(log.args.dropId));
    } catch (err) {
      mark(stage, { status: 'failed' });
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  const field = 'field';
  return (
    <form onSubmit={submit} className="grid items-start gap-10 lg:grid-cols-[1.2fr_1fr]" aria-label="New drop">
      <div className="space-y-6">
        <div>
          <label className="label" htmlFor="title">Title</label>
          <input id="title" className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Launch drop for Agent ID holders" autoComplete="off" />
          <p className="hint num">{titleBytes} of 80 bytes</p>
        </div>

        <fieldset>
          <legend className="label">Token</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Token">
            {(['BNB', 'USDT', 'USDC', 'custom'] as const).map((k) => (
              <label key={k} className="cursor-pointer">
                <input type="radio" name="token" className="peer sr-only" checked={kind === k} onChange={() => setKind(k)} />
                <span className="inline-flex min-h-11 items-center rounded-[4px] px-4 font-semibold shadow-[inset_0_0_0_1px_var(--color-rule)] peer-checked:bg-ink peer-checked:text-slip peer-focus-visible:outline-2 peer-focus-visible:outline-stamp">
                  {k === 'custom' ? 'Other token' : k}
                </span>
              </label>
            ))}
          </div>
          {kind === 'custom' && (
            <div className="mt-3">
              <label className="label" htmlFor="custom">Token contract address</label>
              <input id="custom" className={`${field} num text-sm`} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="0x..." spellCheck={false} autoComplete="off" />
            </div>
          )}
          <p className="hint num" aria-live="polite">
            {!token ? 'Enter a token address.' : info.loading && !info.data ? 'Reading the token...' : info.data ? `${info.data.symbol}, ${info.data.decimals} decimals, your balance ${info.data.balance === undefined ? 'unknown' : fmtAmount(info.data.balance, info.data.decimals)}` : ''}
          </p>
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="per">Amount per claim {symbol && <span className="num font-normal text-soft">({symbol})</span>}</label>
            <input id="per" className={`${field} num`} inputMode="decimal" value={perStr} onChange={(e) => setPerStr(e.target.value)} placeholder="1" autoComplete="off" />
          </div>
          <div>
            <label className="label" htmlFor="claims">Number of claims</label>
            <input
              id="claims"
              className={`${field} num`}
              inputMode="numeric"
              value={named ? String(handles.length) : claimsStr}
              disabled={named}
              onChange={(e) => setClaimsStr(e.target.value)}
              placeholder="50"
              autoComplete="off"
              aria-describedby="claims-hint"
            />
            <p id="claims-hint" className="hint">{named ? 'Set by the handle list below.' : 'Each Agent ID holder takes one.'}</p>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="date">Deadline</label>
          <input id="date" type="date" className={`${field} num sm:max-w-xs`} value={date} onChange={(e) => setDate(e.target.value)} />
          <p className="hint">The drop closes at the end of this day in your time zone.</p>
        </div>

        <div>
          <label className="label" htmlFor="handles">Only these handles <span className="font-normal text-soft">(optional)</span></label>
          <textarea id="handles" className={`${field} num min-h-28 py-2 text-sm`} value={handlesText} onChange={(e) => setHandlesText(e.target.value)} placeholder={'alice.ai, bob.ai\ncarol'} spellCheck={false} />
          <p className="hint">
            {named ? `${handles.length} ${handles.length === 1 ? 'handle' : 'handles'} listed. Only they can claim.` : 'Leave empty to open the drop to every Agent ID holder.'}
            {validity.loading && named ? ' Checking...' : ''}
          </p>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6" aria-label="Review">
        {ready && token && per !== undefined && deadline !== undefined && (
          <Ticket
            link={false}
            now={nowSec}
            drop={{ id: -1, creator: account, deadline, maxClaims: claims, claimed: 0, token, handleList: named, reclaimed: false, amountPerClaim: per, title: title.trim(), symbol, decimals }}
          />
        )}
        <div className="slip p-5">
          <h2 className="text-2xl font-bold tracking-[-0.02em]">Before you sign</h2>
          {summary ? (
            <>
              <p className="mt-3 text-lg leading-snug">{summary}</p>
              <p className="num mt-4 border-t-2 border-dashed border-rule pt-3 text-sm">
                Total locked <b className="font-semibold">{fmtAmount(total!, decimals)} {symbol}</b>
                {token !== NATIVE && <span className="text-soft"> · approval for exactly this amount, never unlimited</span>}
              </p>
            </>
          ) : (
            <p className="mt-3 text-soft">Fill in the form and the exact cost appears here in plain words.</p>
          )}
          {problems.length > 0 && (
            <ul role="alert" className="mt-4 space-y-1 font-semibold text-stamp">
              {problems.map((p) => <li key={p}>{p}</li>)}
            </ul>
          )}
          <button type="submit" className="btn mt-5 w-full" disabled={!ready || busy || wrong || Boolean(dropId !== undefined)}>
            {busy ? 'Working...' : wrong ? 'Switch network first' : summary ? `Lock ${fmtAmount(total!, decimals)} ${symbol} and create` : 'Create drop'}
          </button>
        </div>

        {steps.length > 0 && (
          <ol className="slip space-y-3 p-5" aria-label="Progress" aria-live="polite">
            {steps.map((s, i) => (
              <li key={s.key} className="flex items-start gap-3">
                <span className="num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] bg-ink text-xs text-slip">{i + 1}</span>
                <div className="min-w-0">
                  <p className="font-semibold">{s.label}</p>
                  <p className={`text-sm ${s.status === 'failed' ? 'font-semibold text-stamp' : 'text-soft'}`}>
                    {s.note ?? stepWord[s.status]}
                    {s.hash && (
                      <>
                        {' · '}
                        <ExplorerLink kind="tx" value={s.hash} />
                      </>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
        {error && <p role="alert" className="slip border-l-4 border-stamp p-4 font-semibold text-stamp">{error}</p>}
        {dropId !== undefined && (
          <div className="slip p-5">
            <p className="text-xl font-semibold tracking-tight">Drop #{dropId} is live.</p>
            <a className="btn mt-3 no-underline" href={href(`/drop/${dropId}`)}>
              Open the drop
            </a>
          </div>
        )}
      </aside>
    </form>
  );
}
