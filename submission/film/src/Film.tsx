import React from 'react';
import {AbsoluteFill, Audio, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, Img} from 'remotion';
import {C, Ctx, Coin, Icon, Logo, Panel, TabMark, inter, mono, out, inn, io, pop, useBeat, Seg} from './common';

const T = 14; // transition frames, scenes overlap by T and travel along one current (left)

const SceneShell: React.FC<{dur: number; children: React.ReactNode}> = ({dur, children}) => {
  const f = useCurrentFrame();
  const enter = pop(f, 0, T, out), exit = interpolate(f, [dur - T, dur], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: inn});
  const x = (1 - enter) * 520 - exit * 520;
  const push = 1 + 0.045 * (f / dur);
  return <AbsoluteFill style={{transform: 'translateX(' + x + 'px) scale(' + push + ')', opacity: Math.min(1, enter * 2) * (1 - exit * 0.6)}}>{children}</AbsoluteFill>;
};

const Caption: React.FC<{segs: Seg[]}> = ({segs}) => {
  const f = useCurrentFrame();
  const s = segs.find(x => f >= x.from - 4 && f < x.to + 10);
  if (!s) return null;
  const a = pop(f, s.from - 4, 12), b = 1 - pop(f, s.to + 2, 8, inn);
  const words = s.cap.split(' ');
  return (
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 56, display: 'flex', justifyContent: 'center', opacity: a * b, transform: 'translateY(' + (1 - a) * 18 + 'px)'}}>
      <div style={{background: 'rgba(11,14,17,.88)', border: '1px solid ' + C.line, borderRadius: 14, padding: '16px 30px', fontFamily: inter, fontWeight: 600, fontSize: 40, color: C.ink, maxWidth: 1500, textAlign: 'center', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 12px'}}>
        {words.map((w, i) => { const t = pop(f, s.from - 4 + i * 1.2, 10); return <span key={i} style={{opacity: t, transform: 'translateY(' + (1 - t) * 8 + 'px)', display: 'inline-block'}}>{w}</span>; })}
      </div>
    </div>
  );
};

const H: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <div style={{fontFamily: inter, fontWeight: 800, fontSize: 76, letterSpacing: -2, color: C.ink, lineHeight: 1.05, ...style}}>{children}</div>
);
const Small: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <div style={{fontFamily: inter, fontWeight: 500, fontSize: 24, color: C.mute, ...style}}>{children}</div>
);
const Browser: React.FC<{clip: string; x: number; y: number; w: number; start?: number; rate?: number; from?: number; tag?: string; zoom?: [number, number, number, number][]; children?: React.ReactNode}> = ({clip, x, y, w, start = 0, rate = 1, from = 0, tag = 'tab-credit.vercel.app', zoom = [[0, 960, 540, 1]], children}) => {
  const f = useCurrentFrame(); const h = w * 9 / 16; const a = pop(f, start, 20);
  const zf = zoom.map(z => z[0]);
  const mk = (i: number) => { const v = zoom.map(z => z[i]); return interpolate(f, zf.length > 1 ? zf : [0, 1], zf.length > 1 ? v : [v[0], v[0]], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: io}); };
  const cx = mk(1), cy = mk(2), sc = mk(3), k = (w / 1920) * sc;
  return (
    <div style={{position: 'absolute', left: x, top: y + (1 - a) * 60, width: w, opacity: a, borderRadius: 16, overflow: 'hidden', border: '1px solid ' + C.line, background: C.panel, boxShadow: '0 30px 80px rgba(0,0,0,.55)'}}>
      <div style={{height: 38, background: C.raised, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 8, borderBottom: '1px solid ' + C.line}}>
        {[0, 1, 2].map(i => <div key={i} style={{width: 11, height: 11, borderRadius: 6, background: C.line}} />)}
        <div style={{marginLeft: 14, fontFamily: mono, fontSize: 15, color: C.mute}}>{tag}</div>
        <div style={{marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, fontFamily: inter, fontSize: 14, color: C.good, fontWeight: 600}}><div style={{width: 8, height: 8, borderRadius: 4, background: C.good}} />live on BNB Chain</div>
      </div>
      <div style={{position: 'relative', width: w, height: h}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transformOrigin: '0 0', transform: 'translate(' + (w / 2 - cx * k) + 'px,' + (h / 2 - cy * k) + 'px) scale(' + k + ')'}}><OffthreadVideo src={staticFile('clips/' + clip)} startFrom={from} playbackRate={rate} muted style={{width: 1920, height: 1080}} /></div>
        {children}
      </div>
    </div>
  );
};

/* ---------- scene 1: the wallet, the lenders that say no ---------- */
const S1: React.FC = () => {
  const f = useCurrentFrame(); const b1 = useBeat('s01'), b2 = useBeat('s02');
  const dotsOut = 1 - pop(f, b2.s, 14, inn);
  const card = pop(f, 0, 26);
  const cents = Math.round(interpolate(f, [8, 52], [0, 23], {extrapolateRight: 'clamp', easing: out}));
  const lenders = [{n: 'aave.png', t: 'Aave'}, {n: 'morpho.png', t: 'Morpho'}, {n: 'venus.png', t: 'Venus'}];
  const cardX = 170;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 1020, top: 190, width: 760, opacity: dotsOut}}>
        <div style={{display: 'grid', gridTemplateColumns: 'repeat(21, 1fr)', gap: 9}}>
          {Array.from({length: 309}).map((_, i) => { const a = pop(f, 20 + (i % 21) * 1.2 + Math.floor(i / 21) * 1.6, 12); const hi = i % 21 === 10 && Math.floor(i / 21) === 7; return <div key={i} style={{width: 24, height: 24, borderRadius: 12, background: hi ? C.accent : C.line, opacity: a, transform: 'scale(' + (0.4 + a * 0.6) + ')'}} />; })}
        </div>
        <div style={{fontFamily: inter, fontWeight: 700, fontSize: 34, color: C.ink, marginTop: 30, opacity: pop(f, 70, 14)}}>309 Agent ID holders, read from BNB Chain</div>
        <div style={{fontFamily: inter, fontSize: 24, color: C.mute, marginTop: 6, opacity: pop(f, 78, 14)}}>One dot per wallet. The median holds 0.23 USD or less.</div>
      </div>
      <div style={{position: 'absolute', left: cardX, top: 230, width: 560, opacity: card, transform: 'translateY(' + (1 - card) * 40 + 'px)'}}>
        <Panel style={{padding: 34, height: 520}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 14}}><Icon k="wallet" size={40} color={C.accent} /><div style={{fontFamily: inter, fontWeight: 700, fontSize: 30, color: C.ink}}>Agent ID wallet</div></div>
          <div style={{fontFamily: inter, fontWeight: 800, fontSize: 130, color: C.ink, letterSpacing: -4, marginTop: 36, fontVariantNumeric: 'tabular-nums'}}>0.{String(cents).padStart(2, '0')}<span style={{fontSize: 40, color: C.mute, marginLeft: 12, letterSpacing: 0}}>USD</span></div>
          <div style={{fontFamily: inter, fontSize: 24, color: C.mute, marginTop: -6}}>or less. Median of 309 sampled holders.</div>
          <div style={{height: 1, background: C.line, margin: '30px 0'}} />
          {[['Collateral', '0'], ['Credit history', 'none']].map(([k, v], i) => (
            <div key={k} style={{display: 'flex', justifyContent: 'space-between', fontFamily: inter, fontSize: 28, color: C.mute, marginBottom: 14, opacity: pop(f, 30 + i * 8, 14)}}><span>{k}</span><span style={{color: C.bad, fontWeight: 700}}>{v}</span></div>
          ))}
          <div style={{fontFamily: mono, fontSize: 16, color: C.mute, marginTop: 22, opacity: .8}}>research/USERS.md, BSC block 134850896</div>
        </Panel>
      </div>
      {lenders.map((l, i) => {
        const s = b2.s + 6 + i * 22, a = pop(f, s, 18);
        const y = 190 + i * 215;
        const go = interpolate(f, [s + 24, s + 40, s + 52], [0, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: io});
        const denied = pop(f, s + 40, 10);
        return (
          <React.Fragment key={l.t}>
            <div style={{position: 'absolute', left: 1080, top: y, width: 690, opacity: a, transform: 'translateX(' + (1 - a) * 160 + 'px)'}}>
              <Panel style={{padding: '24px 30px', display: 'flex', alignItems: 'center', gap: 24, height: 150}}>
                <Logo name={l.n} size={92} />
                <div style={{flex: 1}}>
                  <div style={{fontFamily: inter, fontWeight: 700, fontSize: 38, color: C.ink}}>{l.t}</div>
                  <div style={{fontFamily: inter, fontSize: 24, color: C.mute, display: 'flex', alignItems: 'center', gap: 10, marginTop: 6}}><Icon k="lock" size={22} color={C.mute} />collateral required</div>
                </div>
                <div style={{opacity: denied, transform: 'scale(' + (0.6 + denied * 0.4) + ')', display: 'flex', alignItems: 'center', gap: 10, color: C.bad, fontFamily: inter, fontWeight: 700, fontSize: 28}}><Icon k="x" size={34} color={C.bad} w={3} />Denied</div>
              </Panel>
            </div>
            <div style={{position: 'absolute', left: 520 + (1000 - 520) * go + 40, top: y + 43, opacity: go > 0.01 ? 1 : 0}}><Coin size={64} label="1" /></div>
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------- scene 2: incumbents cannot, plain wallets are fakeable, Agent ID is not ---------- */
const S2: React.FC = () => {
  const f = useCurrentFrame(); const b3 = useBeat('s03'), b4 = useBeat('s04'), b5 = useBeat('s05');
  const fin = [{n: 'goldfinch.png', t: 'Goldfinch', k: 'Institutions'}, {n: 'maple.png', t: 'Maple', k: 'KYC and paperwork'}];
  const p3 = 1 - pop(f, b4.s - 6, 14, inn);
  const swarm = Array.from({length: 7});
  const p5 = pop(f, b5.s, 22);
  return (
    <AbsoluteFill>
      {fin.map((l, i) => { const a = pop(f, 4 + i * 12, 20) * p3; return (
        <div key={l.t} style={{position: 'absolute', left: 190 + i * 780, top: 300, width: 720, opacity: a, transform: 'translateY(' + (1 - a) * 50 + 'px)'}}>
          <Panel style={{padding: '30px 34px', display: 'flex', alignItems: 'center', gap: 28}}>
            <Logo name={l.n} size={110} />
            <div><div style={{fontFamily: inter, fontWeight: 700, fontSize: 44, color: C.ink}}>{l.t}</div>
              <div style={{fontFamily: inter, fontSize: 28, color: C.warn, display: 'flex', alignItems: 'center', gap: 10, marginTop: 8}}><Icon k="building" size={28} color={C.warn} />{l.k}</div></div>
          </Panel>
        </div>); })}
      {/* swarm of fake wallets */}
      <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, opacity: pop(f, b4.s - 6, 10) * (1 - pop(f, b5.s - 4, 12, inn))}}>
        {swarm.map((_, i) => {
          const s = b4.s + i * 7, a = pop(f, s, 12), gone = pop(f, s + 34, 14, inn);
          const x = 120 + i * 252, y = 240 + (i % 2) * 150;
          return <div key={i} style={{position: 'absolute', left: x, top: y, opacity: a * (1 - gone), transform: 'scale(' + (0.7 + a * 0.3 - gone * 0.5) + ')'}}>
            <Panel style={{padding: 20, width: 190, textAlign: 'center'}}><Icon k="wallet" size={56} color={C.mute} /><div style={{fontFamily: mono, fontSize: 20, color: C.mute, marginTop: 8}}>0x{(i * 7919 + 4099).toString(16).slice(0, 4)}…</div>
              <div style={{marginTop: 10, display: 'flex', justifyContent: 'center', transform: 'translateY(' + -gone * 120 + 'px)'}}><Coin size={44} /></div></Panel>
          </div>;
        })}
        <div style={{position: 'absolute', left: 0, right: 0, top: 620, textAlign: 'center', fontFamily: inter, fontWeight: 800, fontSize: 64, color: C.ink, opacity: pop(f, b4.s + 20, 18)}}>borrow. vanish. repeat.</div>
      </div>
      {/* the name that cannot be faked */}
      <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, opacity: p5}}>
        <div style={{position: 'absolute', left: 250, top: 220, transform: 'scale(' + (0.85 + p5 * 0.15) + ')'}}>
          <Panel style={{padding: '44px 56px', border: '2px solid ' + C.accent, width: 680}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 16, color: C.accent, fontFamily: inter, fontWeight: 700, fontSize: 26, letterSpacing: 2}}><Icon k="lock" size={30} color={C.accent} />SOULBOUND <span style={{fontWeight: 500, letterSpacing: 0, color: C.mute, fontSize: 24}}>cannot be transferred</span></div>
            <div style={{fontFamily: inter, fontWeight: 800, fontSize: 78, color: C.ink, letterSpacing: -2, marginTop: 14, whiteSpace: 'nowrap'}}>your-name<span style={{color: C.accent}}>.ai</span></div>
            <div style={{fontFamily: inter, fontSize: 26, color: C.mute, marginTop: 6}}>Agent ID</div>
          </Panel>
        </div>
        {[0, 1].map(i => { const a = pop(f, b5.s + 26 + i * 10, 14); const sh = Math.sin(Math.max(0, f - b5.s - 36 - i * 10) * 1.2) * Math.max(0, 1 - (f - b5.s - 36 - i * 10) / 14) * 14;
          return <div key={i} style={{position: 'absolute', left: 1060 + i * 310, top: 250, opacity: a, transform: 'translateX(' + sh + 'px)'}}>
            <Panel style={{padding: 22, width: 280, textAlign: 'center'}}><Icon k="wallet" size={60} color={C.mute} /><div style={{fontFamily: mono, fontSize: 20, color: C.mute, marginTop: 8}}>other wallet {i + 1}</div>
              <div style={{marginTop: 12, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, color: C.bad, fontFamily: inter, fontWeight: 700, fontSize: 24}}><Icon k="x" size={26} color={C.bad} w={3} />cannot move</div></Panel>
          </div>; })}
        <div style={{position: 'absolute', left: 930, top: 345, width: 130, height: 4, background: C.bad, opacity: pop(f, b5.s + 26, 10) * 0.9, borderRadius: 2}} />
        <div style={{position: 'absolute', left: 250, top: 640, display: 'flex', alignItems: 'center', gap: 20, opacity: pop(f, b5.s + 50, 18)}}>
          <Logo name="si-binance.svg" size={64} /><div style={{fontFamily: inter, fontWeight: 700, fontSize: 40, color: C.ink}}>one per Binance user</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- scene 3: the product ---------- */
const S3: React.FC = () => {
  const f = useCurrentFrame(); const b6 = useBeat('s06'), b7 = useBeat('s07'), b8 = useBeat('s08');
  const m = pop(f, 2, 24);
  const steps = [['1', 'first line'], ['2', 'on time'], ['4', 'on time']];
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 120, top: 150, display: 'flex', alignItems: 'center', gap: 26, transform: 'scale(' + (0.6 + m * 0.4) + ')', transformOrigin: 'left center', opacity: m}}>
        <TabMark size={120} /><div style={{fontFamily: inter, fontWeight: 800, fontSize: 130, color: C.ink, letterSpacing: -5}}>Tab</div>
      </div>
      <H style={{position: 'absolute', left: 120, top: 330, fontSize: 60, width: 800, opacity: pop(f, b6.s, 16), transform: 'translateY(' + (1 - pop(f, b6.s, 16)) * 30 + 'px)'}}>Open a tab on your <span style={{color: C.accent}}>name.ai</span></H>
      <H style={{position: 'absolute', left: 120, top: 495, fontSize: 60, width: 800, opacity: pop(f, b7.s, 16), transform: 'translateY(' + (1 - pop(f, b7.s, 16)) * 30 + 'px)'}}>Settle it on time. It doubles.</H>
      <div style={{position: 'absolute', left: 120, top: 690, display: 'flex', alignItems: 'center', gap: 16}}>
        {steps.map(([n, t], i) => { const a = pop(f, b7.s + 14 + i * 22, 16); return (
          <React.Fragment key={n}>
            {i > 0 && <div style={{opacity: a, transform: 'scaleX(' + a + ')', transformOrigin: 'left'}}><Icon k="arrow" size={44} color={C.accent} w={3} /></div>}
            <div style={{opacity: a, transform: 'translateY(' + (1 - a) * 26 + 'px) scale(' + (0.9 + a * 0.1) + ')', background: i === 2 ? C.accent : C.raised, color: i === 2 ? C.ground : C.ink, border: '1px solid ' + (i === 2 ? C.accent : C.line), borderRadius: 14, padding: '16px 28px', fontFamily: inter, fontWeight: 800, fontSize: 46, fontVariantNumeric: 'tabular-nums'}}>{n} <span style={{fontSize: 24, fontWeight: 600, opacity: .8}}>USDT</span></div>
          </React.Fragment>); })}
      </div>
      <div style={{position: 'absolute', left: 120, top: 830, display: 'flex', gap: 14}}>
        {['No fee', 'No collateral'].map((t, i) => { const a = pop(f, b8.s + i * 12, 14); return <div key={t} style={{opacity: a, transform: 'scale(' + (0.85 + a * 0.15) + ')', border: '1px solid ' + C.good, color: C.good, borderRadius: 999, padding: '8px 22px', fontFamily: inter, fontWeight: 700, fontSize: 28, display: 'flex', alignItems: 'center', gap: 10}}><Icon k="check" size={26} color={C.good} w={3} />{t}</div>; })}
      </div>
      <Browser clip="home.mp4" x={960} y={140} w={930} start={6} rate={2.2} from={20} zoom={[[0, 900, 400, 1.4], [b7.s, 900, 400, 1.4], [b7.s + 40, 850, 600, 1.6], [b8.s + 30, 850, 600, 1.6]]} />
    </AbsoluteFill>
  );
};

/* ---------- scene 4: Agent ID in the core ---------- */
const Node: React.FC<{x: number; y: number; w: number; title: string; sub: string; icon?: React.ReactNode; a: number; hi?: boolean}> = ({x, y, w, title, sub, icon, a, hi}) => (
  <div style={{position: 'absolute', left: x, top: y + (1 - a) * 40, width: w, opacity: a}}>
    <Panel style={{padding: 26, border: '1.5px solid ' + (hi ? C.accent : C.line)}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 14}}>{icon}<div style={{fontFamily: inter, fontWeight: 700, fontSize: 30, color: C.ink}}>{title}</div></div>
      <div style={{fontFamily: mono, fontSize: 18, color: C.mute, marginTop: 10}}>{sub}</div>
    </Panel>
  </div>
);
const S4: React.FC = () => {
  const f = useCurrentFrame(); const b9 = useBeat('s09'), b10 = useBeat('s10'), b11 = useBeat('s11');
  const nodeA = pop(f, 0, 20), nodeB = pop(f, 8, 20), nodeC = pop(f, 16, 20);
  const pk1 = interpolate(f, [b9.s + 6, b9.s + 34], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: io});
  const ok = pop(f, b9.s + 38, 10);
  const pk2 = interpolate(f, [b9.s + 60, b9.s + 90], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: io});
  const rec = pop(f, b9.s + 92, 20);
  const feed = [['Joined', ''], ['Borrowed', '1 USDT'], ['Repaid', 'on time']];
  const leave = 1 - pop(f, b11.s - 10, 14, inn);
  return (
    <AbsoluteFill>
      <div style={{opacity: leave}}>
        <Node x={90} y={190} w={470} title="Agentic Wallet" sub="your-wallet 0x…" icon={<Icon k="wallet" size={36} color={C.accent} />} a={nodeA} />
        <Node x={700} y={190} w={520} title="Agent ID" sub="0x60b9…B022F  soulbound" icon={<Icon k="lock" size={36} color={C.accent} />} a={nodeB} hi />
        <Node x={1360} y={190} w={470} title="Tab" sub="0xa5A0…8Af4f  BNB Chain" icon={<TabMark size={36} />} a={nodeC} />
        <div style={{position: 'absolute', left: 560, top: 252, width: 140, height: 3, background: C.line}} /><div style={{position: 'absolute', left: 1220, top: 252, width: 140, height: 3, background: C.line}} />
        <div style={{position: 'absolute', left: 560 + 140 * pk1, top: 214 + 0, opacity: pk1 > 0 && pk1 < 1 ? 1 : 0, fontFamily: mono, fontSize: 18, background: C.accent, color: C.ground, padding: '4px 10px', borderRadius: 8, fontWeight: 700}}>balanceOf</div>
        <div style={{position: 'absolute', left: 716, top: 336, opacity: ok, transform: 'scale(' + (0.8 + ok * 0.2) + ')', fontFamily: mono, fontSize: 24, color: C.good, display: 'flex', alignItems: 'center', gap: 10}}><Icon k="check" size={28} color={C.good} w={3} />Holds an Agent ID: yes</div>
        {/* packet 2: Agent ID handle to Tab */}
        <div style={{position: 'absolute', left: 1220 + 140 * pk2, top: 214, opacity: pk2 > 0 && pk2 < 1 ? 1 : 0, fontFamily: mono, fontSize: 18, background: C.accent, color: C.ground, padding: '4px 10px', borderRadius: 8, fontWeight: 700}}>handleOf</div>
        <div style={{position: 'absolute', left: 1360, top: 340, width: 470, zIndex: 2, opacity: rec, transform: 'translateY(' + (1 - rec) * 30 + 'px)'}}>
          <Panel style={{padding: 24, border: '1.5px solid ' + C.accent}}>
            <div style={{fontFamily: mono, fontSize: 18, color: C.mute}}>record kept under the name, not the address</div>
            <div style={{height: 12}} />
            <div style={{fontFamily: inter, fontWeight: 800, fontSize: 40, color: C.ink}}>your-name<span style={{color: C.accent}}>.ai</span></div>
            {[['line', '1 USDT'], ['on-time repayments', '0'], ['frozen', 'false']].map(([k, v]) => <div key={k} style={{display: 'flex', justifyContent: 'space-between', fontFamily: inter, fontSize: 24, color: C.mute, marginTop: 8}}><span>{k}</span><span style={{color: C.ink, fontWeight: 600}}>{v}</span></div>)}
          </Panel>
        </div>
        {/* event feed */}
        <div style={{position: 'absolute', left: 90, top: 460, width: 1210}}>
          <Panel style={{overflow: 'hidden', opacity: pop(f, b10.s - 8, 16)}}>
            <div style={{padding: '16px 26px', fontFamily: inter, fontWeight: 700, fontSize: 26, color: C.ink, borderBottom: '1px solid ' + C.line}}>Live activity <span style={{color: C.mute, fontWeight: 500, fontSize: 20, marginLeft: 12}}>events carry the handle, never the address</span></div>
            {feed.map(([ev, amt], i) => { const a = pop(f, b10.s + 14 + i * 22, 16); return (
              <div key={ev} style={{display: 'flex', alignItems: 'center', gap: 26, padding: '18px 26px', borderBottom: i < 2 ? '1px solid ' + C.line : 'none', opacity: a, transform: 'translateX(' + (1 - a) * 60 + 'px)', fontFamily: inter, fontSize: 28}}>
                <span style={{fontFamily: mono, color: C.accent, fontWeight: 700, width: 170}}>{ev}</span>
                <span style={{color: C.ink, fontWeight: 700}}>your-name.ai</span><span style={{color: C.mute}}>{amt}</span>
                <span style={{marginLeft: 'auto', fontFamily: mono, fontSize: 20, color: C.mute}}>address: hidden</span>
              </div>); })}
          </Panel>
        </div>
      </div>
      {/* wallet preview */}
      <div style={{position: 'absolute', left: 560, top: 170, width: 800, opacity: pop(f, b11.s - 4, 16), transform: 'translateY(' + (1 - pop(f, b11.s - 4, 16)) * 40 + 'px) scale(' + (0.96 + pop(f, b11.s - 4, 16) * 0.04) + ')'}}>
        <Panel style={{padding: 40, border: '2px solid ' + C.accent}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 14, fontFamily: inter, fontWeight: 700, fontSize: 28, color: C.accent}}><Icon k="shield" size={34} color={C.accent} />Binance Agentic Wallet: preview</div>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 26, fontFamily: inter}}><span style={{fontSize: 28, color: C.mute}}>You receive</span><span style={{fontSize: 74, fontWeight: 800, color: C.good, fontVariantNumeric: 'tabular-nums'}}>+1 USDT</span></div>
          <div style={{display: 'flex', justifyContent: 'space-between', marginTop: 8, fontFamily: inter, fontSize: 26}}><span style={{color: C.mute}}>Risks</span><span style={{color: C.ink, fontWeight: 600}}>none flagged</span></div>
          <div style={{marginTop: 32, display: 'flex', gap: 16}}>
            <div style={{flex: 1, textAlign: 'center', padding: '18px 0', borderRadius: 10, border: '1px solid ' + C.line, color: C.mute, fontFamily: inter, fontWeight: 700, fontSize: 28}}>Reject</div>
            <div style={{flex: 1, textAlign: 'center', padding: '18px 0', borderRadius: 10, background: C.accent, color: C.ground, fontFamily: inter, fontWeight: 800, fontSize: 28, transform: 'scale(' + (1 - 0.06 * (pop(f, b11.s + 60, 4) - pop(f, b11.s + 66, 6))) + ')'}}>Confirm</div>
          </div>
          <div style={{marginTop: 22, textAlign: 'center', fontFamily: inter, fontSize: 24, color: C.mute}}>Nothing moves until you confirm.</div>
        </Panel>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- scene 5: the agent flow beside the live site ---------- */
type L = {at: number; t: string; k?: 'user' | 'agent' | 'dim' | 'ok' | 'bad'; speed?: number};
const Term: React.FC<{lines: L[]; x: number; y: number; w: number; h: number}> = ({lines, x, y, w, h}) => {
  const f = useCurrentFrame();
  const vis = lines.filter(l => f >= l.at);
  const color = (k?: string) => k === 'user' ? C.accent : k === 'ok' ? C.good : k === 'bad' ? C.bad : k === 'dim' ? C.mute : C.ink;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 16, overflow: 'hidden', border: '1px solid ' + C.line, background: '#0E1217', boxShadow: '0 30px 80px rgba(0,0,0,.55)'}}>
      <div style={{height: 38, background: C.raised, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 8, borderBottom: '1px solid ' + C.line}}>
        {[0, 1, 2].map(i => <div key={i} style={{width: 11, height: 11, borderRadius: 6, background: C.line}} />)}<div style={{marginLeft: 14, fontFamily: mono, fontSize: 15, color: C.mute}}>agent: binance-agentic-wallet + tab skills</div>
      </div>
      <div style={{padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: 9, justifyContent: 'flex-end', height: h - 38}}>
        {vis.slice(-10).map((l, i) => { const n = Math.min(l.t.length, Math.floor((f - l.at) * (l.speed || 2.6))); const typing = n < l.t.length;
          return <div key={l.at + l.t} style={{fontFamily: mono, fontSize: l.k === 'user' ? 30 : 24, lineHeight: 1.3, color: color(l.k), fontWeight: l.k === 'user' ? 700 : 400, whiteSpace: 'pre-wrap'}}>{l.k === 'user' ? '> ' : ''}{l.t.slice(0, n)}{typing && <span style={{background: C.accent, color: C.accent}}>_</span>}</div>; })}
      </div>
    </div>
  );
};
const S5: React.FC = () => {
  const f = useCurrentFrame(); const b12 = useBeat('s12'), b13 = useBeat('s13'), b14 = useBeat('s14'), b15 = useBeat('s15'), b16 = useBeat('s16');
  const lines: L[] = [
    {at: b12.s + 2, t: 'join Tab', k: 'user', speed: 1.3},
    {at: b12.s + 22, t: 'your-name.ai can join Tab. Gas only: no funds move, no debt.', k: 'agent'},
    {at: b12.s + 44, t: 'baw contract-call preview: no funds move', k: 'dim'},
    {at: b12.s + 58, t: 'yes', k: 'user', speed: 0.6},
    {at: b13.s + 2, t: 'open my tab', k: 'user', speed: 1.3},
    {at: b13.s + 22, t: 'Agent ID found: your-name.ai', k: 'dim'},
    {at: b13.s + 36, t: 'Status: can borrow. Credit line: 1 USDT', k: 'ok'},
    {at: b13.s + 52, t: '1 USDT, no fee. Due in 72 hours. Repay late and this name is frozen for good.', k: 'agent', speed: 1.8},
    {at: b14.s + 4, t: 'baw contract-call preview: +1 USDT, risks: none', k: 'dim'},
    {at: b14.s + 34, t: 'yes', k: 'user', speed: 0.6},
    {at: b14.s + 52, t: 'Sent. 1 USDT received.', k: 'ok'},
    {at: b15.s + 4, t: 'settle my tab', k: 'user', speed: 1.3},
    {at: b15.s + 22, t: '1. approve exactly 1 USDT', k: 'agent'},
    {at: b15.s + 34, t: '2. repay()', k: 'agent'},
    {at: b15.s + 46, t: 'yes, yes', k: 'user', speed: 0.8},
    {at: b16.s + 2, t: 'Repaid on time. Credit line: 1 USDT -> 2 USDT', k: 'ok', speed: 1.6},
  ];
  const day2 = pop(f, b15.s - 6, 12) * (1 - pop(f, b15.s + 20, 10, inn));
    const rise = pop(f, b16.s + 6, 18);
  return (
    <AbsoluteFill>
      <Term lines={lines} x={50} y={150} w={790} h={620} />
      <div style={{opacity: f < b14.e - 6 ? 1 : 0}}><Browser clip="home.mp4" x={860} y={150} w={1010} start={4} rate={1} from={Math.max(0, 435 - b12.s)} zoom={[[0, 725, 520, 1.7]]} /></div>
      {f >= b14.e - 6 && <Sequence from={b14.e - 6}><Browser clip="back.mp4" x={860} y={150} w={1010} start={-40} rate={0.7} zoom={[[0, 960, 330, 1.3], [b15.s - (b14.e - 6) + 10, 960, 330, 1.3], [b15.s - (b14.e - 6) + 40, 960, 800, 1.2]]} /></Sequence>}
      <div style={{position: 'absolute', left: 900, top: 740, opacity: rise, transform: 'translateY(' + (1 - rise) * 40 + 'px)', width: 930}}>
        <Panel style={{padding: 26, background: 'rgba(20,24,31,.96)', border: '2px solid ' + C.accent, display: 'flex', alignItems: 'center', gap: 28}}>
          <div style={{fontFamily: inter, fontSize: 26, color: C.mute}}>Your line</div>
          <div style={{fontFamily: inter, fontWeight: 800, fontSize: 64, color: C.mute, fontVariantNumeric: 'tabular-nums', textDecoration: 'line-through'}}>1</div><Icon k="arrow" size={40} color={C.accent} w={3} />
          <div style={{fontFamily: inter, fontWeight: 800, fontSize: 86, color: C.accent, fontVariantNumeric: 'tabular-nums'}}>2</div><div style={{fontFamily: inter, fontSize: 30, color: C.ink, fontWeight: 700}}>USDT</div>
        </Panel>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: day2, pointerEvents: 'none'}}>
        <div style={{background: C.accent, color: C.ground, borderRadius: 18, padding: '18px 54px', fontFamily: inter, fontWeight: 800, fontSize: 96, letterSpacing: -2, transform: 'scale(' + (0.8 + day2 * 0.2) + ')'}}>A day later</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- scene 6: close ---------- */
const S6: React.FC = () => {
  const f = useCurrentFrame(); const b17 = useBeat('s17'), b18 = useBeat('s18');
  const m = pop(f, 0, 26);
  return (
    <AbsoluteFill style={{alignItems: 'center'}}>
      <div style={{position: 'absolute', top: 120, display: 'flex', alignItems: 'center', gap: 32, opacity: m, transform: 'scale(' + (0.7 + m * 0.3) + ')'}}>
        <TabMark size={170} /><div style={{fontFamily: inter, fontWeight: 800, fontSize: 190, color: C.ink, letterSpacing: -8}}>Tab</div>
      </div>
      <div style={{position: 'absolute', top: 380, fontFamily: inter, fontWeight: 800, fontSize: 50, color: C.ink, opacity: pop(f, 14, 18), letterSpacing: -1}}>Open a tab on your <span style={{color: C.accent}}>name.ai</span>. Settle it on time and your tab doubles.</div>
      <div style={{position: 'absolute', top: 510, opacity: pop(f, b17.s + 8, 16), transform: 'translateY(' + (1 - pop(f, b17.s + 8, 16)) * 24 + 'px)'}}>
        <Panel style={{padding: '22px 40px', display: 'flex', alignItems: 'center', gap: 22}}><div style={{fontFamily: mono, fontSize: 40, color: C.accent, fontWeight: 700}}>tab-credit.vercel.app</div></Panel>
      </div>
      <div style={{position: 'absolute', top: 640, opacity: pop(f, b17.s + 24, 16), transform: 'translateY(' + (1 - pop(f, b17.s + 24, 16)) * 24 + 'px)'}}>
        <Panel style={{padding: '20px 36px', display: 'flex', alignItems: 'center', gap: 20}}>
          <Logo name="si-bnbchain.svg" size={46} />
          <div><div style={{fontFamily: mono, fontSize: 28, color: C.ink}}>0xa5A063e684D36f9CdE0f5122693085609a68Af4f</div>
          <div style={{fontFamily: inter, fontSize: 22, color: C.good, fontWeight: 600, marginTop: 4}}>BNB Chain mainnet, verified on BscScan</div></div>
        </Panel>
      </div>
      <div style={{position: 'absolute', top: 800, display: 'flex', alignItems: 'center', gap: 36, opacity: pop(f, b18.s, 18)}}>
        <Logo name="si-binance.svg" size={52} /><Logo name="si-bnbchain.svg" size={52} /><Logo name="si-tether.svg" size={52} />
        <div style={{fontFamily: inter, fontWeight: 700, fontSize: 40, color: C.accent}}>#BinanceWalletHackathon</div>
      </div>
    </AbsoluteFill>
  );
};

const BrandChip: React.FC<{total: number; first: number}> = ({first}) => {
  const f = useCurrentFrame(); const a = pop(f, 4, 16) * (1 - pop(f, first - 6, 10, inn));
  return <div style={{position: 'absolute', left: 48, top: 30, display: 'flex', alignItems: 'center', gap: 12, opacity: a}}><TabMark size={40} /><div style={{fontFamily: inter, fontWeight: 800, fontSize: 34, color: C.ink, letterSpacing: -1}}>Tab</div><div style={{fontFamily: inter, fontWeight: 500, fontSize: 24, color: C.mute, marginLeft: 8}}>borrow 1 USDT on your name.ai</div></div>;
};

export const Film: React.FC<{p: {total: number; scenes: {n: number; from: number; to: number}[]; segs: Seg[]}}> = ({p}) => {
  const comps = [S1, S2, S3, S4, S5, S6];
  return (
    <AbsoluteFill style={{background: C.ground}}>
      {p.scenes.map((sc, i) => { const S = comps[sc.n - 1]; const dur = sc.to - sc.from + T; return (
        <Sequence key={sc.n} from={sc.from} durationInFrames={dur}>
          <Ctx.Provider value={{segs: p.segs, scenes: p.scenes, sceneFrom: sc.from}}><SceneShell dur={dur}><div style={{position: 'absolute', inset: 0, transform: 'translateY(' + ([0, 90, 0, 70, 0, 0][sc.n - 1]) + 'px)'}}><S /></div></SceneShell></Ctx.Provider>
        </Sequence>); })}
      <BrandChip total={p.total} first={p.scenes[5].from} />
      <Caption segs={p.segs} />
      <Audio src={staticFile('audio/narration.wav')} />
    </AbsoluteFill>
  );
};
