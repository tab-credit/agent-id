import { useState } from 'react';
import { useLoad } from '../hooks.ts';
import { ago, CLIMB_RULE, fmtNum, fmtUsdt, hasAmount, joinPrompt, KIND_LABEL, RUNGS, TERM_SECONDS } from '../lib.ts';
import { Join } from '../join.tsx';
import { loadPool } from '../data.ts';
import { CopyBox, Empty, ErrorBox, Rise } from '../ui.tsx';
import { WalletCheck } from '../check.tsx';
import { href } from '../route.ts';

const STAGES = [
  {
    name: 'Join Tab',
    text: 'Put your Agent ID on the board. Gas only, no funds move, no debt, once per Agent ID.',
    you: joinPrompt,
    agent: 'Previews the join call to the Tab contract, shows what it does and waits for your confirmation.',
  },
  {
    name: 'Open my tab',
    text: 'Borrow your first 1 USDT. No fee, due in 72 hours, and the USDT lands in the same wallet.',
    you: 'Use the tab skill to open my tab on BNB Chain with my Agentic Wallet',
    agent: 'Reads your line from the chain, previews the 1 USDT borrow and waits for your yes.',
  },
  {
    name: 'Check my tab',
    text: 'See your line, what is open and how long is left. Reading needs no wallet connection.',
    you: 'Use the tab skill to check my tab on BNB Chain with my Agentic Wallet',
    agent: 'Reads the chain: your line of 1, 2 or 4 USDT, any open tab and the time left to settle.',
  },
  {
    name: 'Settle my tab',
    text: 'Hold the full line a day, settle within 72 hours and your tab doubles, up to 4 USDT.',
    you: 'Use the tab skill to settle my tab on BNB Chain with my Agentic Wallet',
    agent: 'Previews two transactions, an exact USDT approval and then the repay, and waits for your yes on each.',
  },
] as const;

const FAQ = [
  ['What is Tab?', 'A small credit line for Agent ID holders on BNB Chain. Open a tab of 1 USDT on your name.ai, settle it on time and your tab doubles, up to 4 USDT.'],
  ['Does it cost anything?', 'No fee. You borrow 1 USDT and settle 1 USDT. The only cost is network gas.'],
  ['Can I join without borrowing?', 'Yes. Joining is free, gas only, and takes no debt. It puts your Agent ID on the board once. A join is a visit, not a loan.'],
  ['What if I settle late?', 'A tab left past its 72 hours can be written off, the pool takes the loss and that Agent ID is frozen for good. The record belongs to the handle, and a handle cannot move to another wallet.'],
  ['Who runs it?', 'Nobody. The contract has no owner, no admin and no privileged key, and its verified source is public on BscScan.'],
  ['Where does the money come from?', 'Backers fund the pool with USDT and receive shares priced on its net asset value. Defaults come out of that value, so backing the pool is real exposure.'],
] as const;

function Hero({ count }: { count: number | undefined }) {
  return (
    <section aria-labelledby="hero-h" className="pt-10 md:pt-14">
      <h1
        id="hero-h"
        className="text-[18vw] font-extrabold leading-[0.88] tracking-[-0.055em] md:text-[min(13.5vw,200px)]"
      >
        Put it on
        <span className="mt-[0.04em] flex items-baseline gap-[0.22em]">
          <span>my</span>
          <span className="shutter relative inline-block h-[0.74em] min-w-0 flex-1 translate-y-[0.02em] self-baseline overflow-hidden">
            <img
              src="pictures/ledger-goods.jpg"
              alt="tab"
              width="1717"
              height="2749"
              className="absolute inset-0 h-full w-full object-cover object-[50%_32%]"
            />
          </span>
        </span>
      </h1>
      <div className="mt-10 grid gap-x-8 gap-y-8 md:mt-14 md:grid-cols-12">
        <div className="md:col-span-5">
          <Rise>
            <p className="max-w-[34ch]">Open a tab on your name.ai. Settle it on time and your tab doubles.</p>
          </Rise>
          <Rise delay={1} className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
            <a
              className="btn"
              href="#join"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('join')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Join Tab, it is free
            </a>
            <a className="link" href={href('/check')}>
              Check my tab
            </a>
          </Rise>
          <Rise delay={2}>
            <p className="mt-8 max-w-[34ch]">
              Your first line is 1 USDT, no fee, due in 72 hours. A tab you never settle stays on the board for good.
            </p>
          </Rise>
        </div>
        <Rise delay={1} className="md:col-span-7">
          <Join count={count} onJoined={() => undefined} />
        </Rise>
      </div>
    </section>
  );
}

function Numbers({ pool, error, reload }: { pool: ReturnType<typeof usePool>['data']; error?: string; reload: () => void }) {
  return (
    <section aria-labelledby="num-h" className="mt-40">
      <h2 id="num-h" className="sr-only">
        The pool in numbers
      </h2>
      {error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : pool ? (
        <Rise>
          <p className="lead max-w-[28em] !text-[24px] md:!text-[32px] [&_b]:font-extrabold">
            <b className="num">{fmtNum(pool.distinctHandles)}&nbsp;names</b> are on the board. The pool has opened <b className="num">{fmtNum(pool.loans)}&nbsp;tabs</b>,{' '}
            <b className="num">{fmtNum(pool.repaidOnTime)}</b> settled on time and <b className="num">{fmtUsdt(pool.totalWrittenOff)}&nbsp;USDT</b> written off, with{' '}
            <b className="num">{fmtUsdt(pool.outstanding)}&nbsp;USDT</b> out and <b className="num">{fmtUsdt(pool.nav)}&nbsp;USDT</b> in the pool.
          </p>
        </Rise>
      ) : (
        <p className="lead !text-[24px] md:!text-[32px]">Reading the pool from BNB Chain...</p>
      )}
    </section>
  );
}

function usePool() {
  return useLoad(() => loadPool(6), []);
}

function Stages() {
  const [i, setI] = useState(0);
  const s = STAGES[i];
  return (
    <section aria-labelledby="how-h" className="mt-40 grid md:min-h-[78svh] md:grid-cols-2">
      <div className="flex flex-col justify-between gap-12 bg-surface p-6 md:p-10">
        <div key={i} className="swap">
          <h2 id="how-h" className="text-[length:var(--text-head)]">
            {s.name}
          </h2>
          <p className="mt-6 max-w-[30ch]">{s.text}</p>
        </div>
        <div>
          <input
            type="range"
            className="stage"
            min={0}
            max={STAGES.length - 1}
            step={1}
            value={i}
            onChange={(e) => setI(Number(e.target.value))}
            aria-label="Step"
            aria-valuetext={s.name}
          />
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            {STAGES.map((st, k) => (
              <button
                key={st.name}
                type="button"
                onClick={() => setI(k)}
                aria-pressed={k === i}
                className={`text-left text-[length:var(--text-small)] font-bold transition-opacity ${k === i ? '' : 'opacity-70 hover:opacity-100'}`}
              >
                {st.name}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="on-board flex items-center bg-board p-6 text-chalk md:p-10">
        <div data-ui="" key={i} className="swap w-full max-w-[460px] space-y-6">
          <div>
            <p className="label">You tell your agent</p>
            <CopyBox value={s.you} />
          </div>
          <div>
            <p className="label">Your agent</p>
            <p>{s.agent}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Lines({ rungs, loading }: { rungs: { units: bigint; handles: string[] }[]; loading: boolean }) {
  return (
    <section aria-labelledby="lines-h" className="mt-40">
      <Rise>
        <h2 id="lines-h" className="max-w-[12em] text-[length:var(--text-head)]">
          Every name starts at 1 USDT.
        </h2>
      </Rise>
      <div className="mt-16 grid gap-x-8 gap-y-12 md:grid-cols-12 md:items-end">
        <Rise className="md:col-span-4">
          <img
            src="pictures/ledger-cash.jpg"
            alt="A page of a general store's cash ledger, names down the left and amounts in the column on the right"
            width="1249"
            height="2000"
            loading="lazy"
            className="aspect-[4/5] w-full object-cover object-top md:w-[85%]"
          />
        </Rise>
        <ol className="space-y-14 md:col-span-7 md:col-start-6">
          {RUNGS.map((r, k) => {
            const handles = rungs[k]?.handles ?? [];
            return (
              <Rise as="li" key={r.units.toString()} delay={k} className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-1 sm:grid-cols-[9rem_1fr]">
                <span className="num text-[length:var(--text-lead)] font-extrabold leading-none tracking-[-0.04em]">{r.label}</span>
                <span>
                  {r.note}.
                  <span className="mt-2 block font-bold [overflow-wrap:anywhere]">
                    {loading ? '...' : handles.length ? handles.slice(0, 6).map((h) => `${h}.ai`).join(', ') + (handles.length > 6 ? ` and ${handles.length - 6} more` : '') : 'No names here yet'}
                  </span>
                </span>
              </Rise>
            );
          })}
          <li className="font-bold">{CLIMB_RULE}.</li>
        </ol>
      </div>
    </section>
  );
}

function History() {
  return (
    <section aria-labelledby="hist-h" className="mt-40">
      <h2 id="hist-h" className="text-[length:var(--text-head)]">
        Every counter kept a tab.
      </h2>
      <div className="mt-16 grid gap-x-8 gap-y-12 md:grid-cols-12">
        <Rise className="md:col-span-5">
          <p className="max-w-[30ch]">
            A name and a number behind the counter. Settle it and it comes off the board. Skip it and it stays. Tab keeps that board on BNB Chain, under your Agent ID.
          </p>
        </Rise>
        <div className="grid gap-4 md:col-span-7 md:grid-cols-5">
          <Rise className="md:col-span-5">
            <img src="pictures/store-bar.jpg" alt="Customers and staff at a rural general store counter, shelves of tinned goods behind them" width="1436" height="1138" loading="lazy" className="w-full" />
            <p className="hint">The counter of a rural general store in North Carolina.</p>
          </Rise>
          <Rise delay={1} className="md:col-span-5">
            <img src="pictures/tally-sticks.jpg" alt="Carved wooden tally sticks and marked blocks in a museum case" width="1920" height="1500" loading="lazy" className="w-full" />
            <p className="hint">Tally sticks: the oldest way to keep a name against a number.</p>
          </Rise>
        </div>
      </div>
      <div className="mt-24 h-[58svh] overflow-hidden">
        <img src="pictures/store-aisle.jpg" alt="The long aisle of a hardware store in 1900, stoves down the middle and glass counters on the right" width="1487" height="1187" loading="lazy" className="drift h-full w-full object-cover object-[50%_60%]" />
      </div>
      <p className="hint">Hoare Hardware Store, Tekoa, Washington, 1900.</p>
    </section>
  );
}

function Recent({ pool }: { pool: NonNullable<ReturnType<typeof usePool>['data']> | undefined }) {
  return (
    <section aria-labelledby="act-h" className="mt-40">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h2 id="act-h" className="text-[length:var(--text-head)]">
          Latest on the board
        </h2>
        <a className="link" href={href('/feed')}>
          Full activity
        </a>
      </div>
      {pool && pool.feed.length > 0 ? (
        <ul className="mt-12 space-y-5">
          {pool.feed.map((f, i) => (
            <Rise as="li" key={i} delay={i % 3} className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <span className="text-[length:var(--text-lead)] font-extrabold leading-none tracking-[-0.04em] [overflow-wrap:anywhere]">{f.handle ? `${f.handle}.ai` : 'An Agent ID'}</span>
              <span className={`sm:col-auto ${f.kind === 'RepaidOnTime' ? 'font-bold text-good' : ''}`}>
                {f.kind === 'WrittenOff' ? 'never settled, stays on the board' : KIND_LABEL[f.kind]}
              </span>
              <span className="num col-span-2 text-[length:var(--text-small)] sm:col-span-1">
                {hasAmount(f.kind) && `${fmtUsdt(f.amount)} USDT, `}
                {ago(f.time, pool.now)}
              </span>
            </Rise>
          ))}
        </ul>
      ) : pool ? (
        <div className="mt-12">
          <Empty>No activity yet. The first join or borrow writes the first line.</Empty>
        </div>
      ) : null}
    </section>
  );
}

function Faq() {
  return (
    <section aria-labelledby="faq-h" className="mt-40">
      <h2 id="faq-h" className="text-[length:var(--text-head)]">
        Questions about your tab
      </h2>
      <div className="mt-16 space-y-9 md:ml-[33.3%]">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group -mx-4 px-4 py-3 open:bg-surface md:-mx-6 md:px-6">
            <summary className="flex cursor-pointer items-center justify-between gap-6 text-[24px] leading-tight">
              {q}
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180">
                <path d="M3 7l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
            </summary>
            <p className="mt-4 max-w-[48ch] pb-2">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Home({ addr }: { addr: string }) {
  const { data: pool, error, loading, reload } = usePool();
  return (
    <div>
      <Hero count={pool?.distinctHandles} />
      <Numbers pool={pool} error={error} reload={reload} />
      <Stages />
      <History />
      <Lines rungs={pool?.rungs ?? []} loading={loading && !pool} />
      <Recent pool={pool} />
      <section aria-labelledby="check-h" className="mt-40 grid gap-x-8 gap-y-8 md:grid-cols-12 md:items-start">
        <div className="md:col-span-5">
          <h2 id="check-h" className="text-[length:var(--text-head)]">
            Check my tab
          </h2>
          <p className="mt-6 max-w-[30ch]">
            Paste your Agentic Wallet address. Tab only reads public chain data here; borrowing itself stays inside your agent.
          </p>
        </div>
        <div className="md:col-span-6 md:col-start-7">
          <WalletCheck path="/check" addr={addr} label="Look up an address" />
        </div>
      </section>
      <Faq />
      <p className="sr-only">{TERM_SECONDS}</p>
    </div>
  );
}
