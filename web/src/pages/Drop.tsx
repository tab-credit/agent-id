import { WalletCheck } from '../check.tsx';
import { CHAIN_ID, HANDOUT } from '../config.ts';
import { loadDropPage, loadStatuses } from '../data.ts';
import { useLoad } from '../hooks.ts';
import { ago, claimCommand, claimPrompt, dropState, fmtAmount, fmtDate, isAddr, STATUS_TEXT } from '../lib.ts';
import { href } from '../route.ts';
import { CopyBox, Empty, ErrorBox, ExplorerLink, StatusStamp, Ticket, TicketSkeleton, tokenName } from '../ui.tsx';

export function DropPage({ id, addr }: { id: number; addr: string }) {
  const page = useLoad(() => loadDropPage(id), [id]);
  const valid = isAddr(addr);
  const st = useLoad(() => loadStatuses([id], addr as `0x${string}`), [id, addr], valid && Boolean(page.data?.drop));
  const drop = page.data?.drop;
  const now = page.data?.now ?? 0;
  const status = valid ? st.data?.[id] : undefined;

  return (
    <div className="pt-8 md:pt-12">
      <a href={href('/', { a: valid ? addr : undefined })} className="text-sm font-semibold">
        Back to the board
      </a>

      {page.error && !drop && <div className="mt-6"><ErrorBox message={`Could not read this drop. ${page.error}`} onRetry={page.reload} /></div>}
      {page.loading && !drop && <div className="mt-6"><TicketSkeleton /></div>}
      {page.data && !drop && (
        <div className="mt-6">
          <Empty title={`There is no drop #${id}.`}>
            <a className="font-semibold text-ink underline" href={href('/')}>
              See the open drops
            </a>
            .
          </Empty>
        </div>
      )}

      {drop && (
        <>
          <h1 className="mt-4 max-w-[26ch] text-[clamp(1.9rem,4vw,3.25rem)] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance [overflow-wrap:anywhere]">
            {drop.title || 'Untitled drop'}
          </h1>
          <div className="mt-8">
            <Ticket drop={drop} now={now} link={false} status={status} title={false} />
          </div>

          <div className="mt-12 grid items-start gap-10 lg:grid-cols-[1.25fr_1fr]">
            <section aria-labelledby="mine-h" className="space-y-6">
              <WalletCheck path={`/drop/${id}`} addr={addr} label="Can your Agent ID claim this?" />
              {valid && (
                <div aria-live="polite" className="space-y-6">
                  {st.error && <ErrorBox message={`Could not read your status. ${st.error}`} onRetry={st.reload} />}
                  {st.loading && !st.data && <p className="hint">Reading your status...</p>}
                  {status && (
                    <div className="slip flex flex-wrap items-center gap-4 p-5">
                      <StatusStamp status={status} />
                      <p className="min-w-[12rem] flex-1 text-lg leading-snug">{STATUS_TEXT[status]}</p>
                    </div>
                  )}
                </div>
              )}
              {(status === 'Claimable' || (!valid && dropState(drop, now) === 'open')) && (
                <div className="space-y-4">
                  <h2 id="mine-h" className="text-2xl font-bold tracking-[-0.02em]">
                    {status === 'Claimable' ? 'Tell your agent' : 'When you can claim'}
                  </h2>
                  {status === 'Claimable' ? (
                    <>
                      <p className="text-soft">Say this to your Binance Agentic Wallet agent. It previews the claim, then waits for you to confirm in the Binance App.</p>
                      <CopyBox label="Say this" value={claimPrompt(id)} />
                      <CopyBox
                        label="Or run the exact command"
                        value={claimCommand({ chainId: CHAIN_ID, from: addr, to: HANDOUT!, id })}
                        hint="Shows the parsed call and the balance change before anything is sent."
                      />
                    </>
                  ) : (
                    <p className="text-soft">Check your wallet above. If your Agent ID can claim, you get the exact sentence and command for your agent here.</p>
                  )}
                  <p className="hint">Claims happen in your agent, not on this site. Handout never asks you to scan, pair or connect an Agentic Wallet.</p>
                </div>
              )}
            </section>

            <section aria-labelledby="facts-h" className="space-y-8">
              <div>
                <h2 id="facts-h" className="text-2xl font-bold tracking-[-0.02em]">
                  The drop
                </h2>
                <dl className="mt-3 divide-y-2 divide-dashed divide-rule border-y-2 border-dashed border-rule text-sm">
                  <Fact k="Each share">
                    <span className="num">
                      {fmtAmount(drop.amountPerClaim, drop.decimals)} {tokenName(drop)}
                    </span>
                  </Fact>
                  <Fact k="Shares">
                    <span className="num">
                      {drop.claimed} claimed of {drop.maxClaims}
                    </span>
                  </Fact>
                  <Fact k="Who can claim">{drop.handleList ? 'The handles the creator listed' : 'Any Agent ID holder'}</Fact>
                  <Fact k="Deadline">
                    <span className="num">{fmtDate(drop.deadline, true)}</span>
                  </Fact>
                  <Fact k="Creator">
                    <ExplorerLink kind="address" value={drop.creator} />
                  </Fact>
                  {drop.token !== '0x0000000000000000000000000000000000000000' && (
                    <Fact k="Token contract">
                      <ExplorerLink kind="address" value={drop.token} />
                    </Fact>
                  )}
                </dl>
              </div>
              <div>
                <h2 className="text-2xl font-bold tracking-[-0.02em]">Claimed so far</h2>
                <ul className="mt-3 space-y-2">
                  {page.data!.feed.length === 0 && (
                    <li className="slip px-4 py-3 text-soft">Nobody yet. The first claim appears here by handle.</li>
                  )}
                  {page.data!.feed.map((f, i) => (
                    <li key={i} className="slip tear px-4 py-2">
                      <span className="num font-semibold">{f.handle ? `${f.handle}.ai` : 'an Agent ID holder'}</span>
                      <span className="num text-sm text-soft"> · {ago(f.time, now)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Fact({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-soft">{k}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}
