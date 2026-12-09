import React from 'react';
import {Easing, interpolate, useCurrentFrame, Img, staticFile} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Inter';
import {loadFont as loadMono} from '@remotion/google-fonts/JetBrainsMono';
export const inter = loadFont('normal', {weights: ['400','500','600','700','800']}).fontFamily;
export const mono = loadMono('normal', {weights: ['400','500','700']}).fontFamily;
export const C = {ground:'#0B0E11', panel:'#14181F', raised:'#1C212A', line:'#262C36', ink:'#EAECEF', mute:'#848E9C', accent:'#FCD535', good:'#2EBD85', bad:'#F6465D', warn:'#F0B90B'};
export const out = Easing.bezier(0.16, 1, 0.3, 1);
export const inn = Easing.bezier(0.7, 0, 0.84, 0);
export const io = Easing.bezier(0.65, 0, 0.35, 1);
export const pop = (f: number, s: number, d = 18, e = out) => interpolate(f, [s, s + d], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e});
export type Seg = {id: string; scene: number; cap: string; from: number; to: number};
export const Ctx = React.createContext<{segs: Seg[]; scenes: any[]; sceneFrom: number}>({segs: [], scenes: [], sceneFrom: 0});
/** local frame at which a beat starts / ends inside the current scene */
export const useBeat = (id: string) => {
  const c = React.useContext(Ctx); const s = c.segs.find(x => x.id === id)!;
  return {s: s.from - c.sceneFrom, e: s.to - c.sceneFrom};
};
export const Panel: React.FC<{style?: React.CSSProperties; children?: React.ReactNode}> = ({style, children}) => (
  <div style={{background: C.panel, border: '1px solid ' + C.line, borderRadius: 14, ...style}}>{children}</div>
);
export const Logo: React.FC<{name: string; size: number; style?: React.CSSProperties}> = ({name, size, style}) => (
  <Img src={staticFile('logos/' + name)} style={{width: size, height: size, borderRadius: size * 0.22, objectFit: 'contain', ...style}} />
);
export const TabMark: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 28 28"><path d="M3 7a3 3 0 0 1 3-3h7.5a3 3 0 0 1 2.4 1.2L17.4 7H22a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill={C.accent}/><path d="M9 13h10M14 13v7" stroke={C.ground} strokeWidth="2.4" strokeLinecap="round"/></svg>
);
const ip = (d: string | string[]) => (Array.isArray(d) ? d : [d]).map((x, i) => <path key={i} d={x} />);
export const Icon: React.FC<{k: 'wallet'|'lock'|'check'|'x'|'shield'|'user'|'arrow'|'building'|'copy'; size?: number; color?: string; w?: number}> = ({k, size = 32, color = C.ink, w = 2}) => {
  const P: Record<string, string[]> = {
    wallet: ['M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2', 'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4'],
    lock: ['M7 11V7a5 5 0 0 1 10 0v4', 'M5 11h14v10H5z'],
    check: ['M20 6 9 17l-5-5'],
    x: ['M18 6 6 18', 'M6 6l12 12'],
    shield: ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z'],
    user: ['M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
    arrow: ['M5 12h14', 'm12 5 7 7-7 7'],
    building: ['M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z', 'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2', 'M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2', 'M10 6h4', 'M10 10h4', 'M10 14h4', 'M10 18h4'],
    copy: ['M8 8h12v12H8z', 'M4 16V4h12'],
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{ip(P[k])}</svg>;
};
export const Coin: React.FC<{size?: number; label?: string; style?: React.CSSProperties}> = ({size = 64, label = '1', style}) => (
  <div style={{width: size, height: size, borderRadius: '50%', background: C.accent, color: C.ground, fontFamily: inter, fontWeight: 800, fontSize: size * 0.46, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'inset 0 0 0 ' + size * 0.06 + 'px rgba(11,14,17,.18)', ...style}}>{label}</div>
);
