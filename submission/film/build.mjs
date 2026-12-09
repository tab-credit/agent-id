// Builds timings (props.json) and the mixed narration from per-sentence clips.
// usage: node build.mjs <audioDir> <outDir>
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const [audioDir, outDir] = process.argv.slice(2);
const vo = JSON.parse(fs.readFileSync(new URL('./vo.json', import.meta.url)));
const FPS = 30, LEAD = 0.5, GAP_IN = 0.2, GAP_SCENE = 0.5, TAIL = 2.4;
fs.mkdirSync(outDir + '/trim', {recursive: true});
const dur = f => parseFloat(execFileSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','csv=p=0', f]).toString());
let t = LEAD; const segs = []; let prevScene = null;
for (const s of vo.segments) {
  const src = audioDir + '/' + s.id + '.wav', out = outDir + '/trim/' + s.id + '.wav';
  if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(src).mtimeMs) execFileSync('ffmpeg', ['-y','-loglevel','error','-i',src,'-af','silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse,atempo=1.1,loudnorm=I=-19:TP=-1.5:LRA=7','-ar','44100','-ac','1',out]);
  const d = dur(out);
  if (prevScene !== null) t += (s.id === 's17' ? 1.4 : s.scene !== prevScene ? GAP_SCENE : GAP_IN);
  segs.push({id: s.id, scene: s.scene, cap: s.cap, start: t, end: t + d, file: out});
  t += d; prevScene = s.scene;
}
const total = t + TAIL;
const inputs = segs.flatMap(s => ['-i', s.file]);
const filt = segs.map((s,i) => '[' + i + ':a]adelay=' + Math.round(s.start*1000) + ':all=1[a' + i + ']').join(';') + ';' + segs.map((_,i)=>'[a'+i+']').join('') + 'amix=inputs=' + segs.length + ':normalize=0:dropout_transition=0,apad=whole_dur=' + total.toFixed(3) + ',loudnorm=I=-16:TP=-1.5:LRA=7[o]';
execFileSync('ffmpeg', ['-y','-loglevel','error',...inputs,'-filter_complex',filt,'-map','[o]','-t',total.toFixed(3),'-ar','44100','-ac','2',outDir + '/narration.wav']);
// scenes: start 0.35s before first segment of the scene
const scenes = []; for (const s of segs) { if (!scenes.length || scenes[scenes.length-1].n !== s.scene) scenes.push({n: s.scene, from: Math.max(0, s.start - 0.35)}); }
scenes.forEach((sc,i)=>{ sc.to = i < scenes.length-1 ? scenes[i+1].from : total; sc.from = Math.round(sc.from*FPS); sc.to = Math.round(sc.to*FPS); });
const props = {fps: FPS, total: Math.round(total*FPS), scenes, segs: segs.map(s => ({id:s.id, scene:s.scene, cap:s.cap, from: Math.round(s.start*FPS), to: Math.round(s.end*FPS)}))};
fs.writeFileSync(outDir + '/props.json', JSON.stringify(props, null, 1));
console.log('total s', total.toFixed(1), 'scenes', JSON.stringify(scenes.map(s=>[s.n,(s.from/FPS).toFixed(1),(s.to/FPS).toFixed(1)])));
