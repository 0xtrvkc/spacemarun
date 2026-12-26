// Every sound is made in code except the Commander, who is a computer voice
// generated for this game. Nothing here comes from another game or a song.
import scream from './voice/scream.mp3?inline';
import go from './voice/go.mp3?inline';
import oi from './voice/oi.mp3?inline';
import why from './voice/why.mp3?inline';
import snack from './voice/snack.mp3?inline';
import flat from './voice/flat.mp3?inline';
import type { Cue } from './hunters';

const LINES = { scream, go, oi, why, snack, flat };
export type Line = keyof typeof LINES;

let ctx: AudioContext | null = null, out: GainNode, hum: GainNode, musicBus: GainNode;
let noise: AudioBuffer, growl: OscillatorNode, shiver: OscillatorNode, whose = 0;
const voices = new Map<Line, AudioBuffer>();
let speaking: AudioBufferSourceNode | null = null;
let muted = false, playing = false, nextNote = 0, step = 0, tempo = 0.15;

/** Browsers only allow sound after a tap, so this is called from the first one. */
export function unlock() {
  if (ctx) { if (ctx.state !== 'running') void ctx.resume().catch(() => {}); return; }
  try { ctx = new AudioContext(); } catch { return; }
  out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8;
  const squash = ctx.createDynamicsCompressor(); out.connect(squash).connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(out);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Whatever is behind him: always there, louder as it gets closer.
  hum = ctx.createGain(); hum.gain.value = 0;
  const o = growl = ctx.createOscillator(); o.type = 'sawtooth';
  const wob = shiver = ctx.createOscillator(); const wg = ctx.createGain(); wg.gain.value = 9;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190;
  wob.connect(wg).connect(o.frequency); o.connect(lp).connect(hum).connect(out); o.start(); wob.start();
  chaser(whose);
  for (const [k, uri] of Object.entries(LINES)) {
    const raw = atob(uri.slice(uri.indexOf(',') + 1)), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    ctx.decodeAudioData(bytes.buffer).then((b) => voices.set(k as Line, b)).catch(() => {});
  }
}
/** Everyone rumbles differently: a stomach, rockets, plastic, a heartbeat, an organ, a trolley. */
export function chaser(n: number) { whose = n; if (!ctx) return; const [hz, wob, shape] = ([[41, 5.5, 'sawtooth'], [58, 14, 'sawtooth'], [48, 23, 'square'], [36, 2.2, 'sawtooth'], [65, 4, 'square'], [52, 17, 'sawtooth']] as const)[n]; growl.type = shape; growl.frequency.value = hz; shiver.frequency.value = wob; }
export function setMuted(m: boolean) { muted = m; if (ctx) out.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.02); }
export function suspend(on: boolean) { if (ctx) void (on ? ctx.suspend() : ctx.resume()).catch(() => {}); }

function tone(type: OscillatorType, from: number, to: number, secs: number, vol: number, delay = 0, bus?: AudioNode) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + secs);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + secs);
  o.connect(g).connect(bus ?? out); o.start(t); o.stop(t + secs + 0.02);
}
function hiss(freq: number, secs: number, vol: number, delay = 0, type: BiquadFilterType = 'bandpass', bus?: AudioNode) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + secs);
  s.connect(f).connect(g).connect(bus ?? out); s.start(t, Math.random() * 0.5); s.stop(t + secs + 0.02);
}

export const sfx = {
  foot: () => hiss(900, 0.04, 0.12),
  lane: () => hiss(1800, 0.09, 0.18),
  jump: () => tone('square', 240, 620, 0.16, 0.1),
  slide: () => hiss(700, 0.35, 0.28),
  land: () => tone('sine', 150, 60, 0.09, 0.35),
  // Climbs a scale as the combo grows, so a long one sounds like it.
  loot: (combo: number, rare: boolean) => { const f = 520 * 2 ** ([0, 2, 4, 7, 9][combo % 5] / 12 + Math.min(2, Math.floor(combo / 5) * 0.25)); tone('triangle', f, f * 1.5, 0.12, 0.22); if (rare) for (let i = 1; i < 5; i++) tone('square', f * 1.26 ** i, f * 1.26 ** i, 0.12, 0.08, i * 0.06); },
  path: (combo: number) => { const f = 392 * 2 ** ([0, 4, 7, 12][combo % 4] / 12); tone('sine', f, f, 0.16, 0.2); tone('sine', f * 1.5, f * 1.5, 0.2, 0.14, 0.07); },
  near: (c: number) => { for (let i = 0; i <= c; i++) tone('square', 520 * 1.19 ** i, 540 * 1.19 ** i, 0.09, 0.09, i * 0.045); },
  crash: (kind: string) => { tone('sine', 170, 34, 0.28, 0.8); hiss(kind === 'forms' ? 3800 : kind === 'snot' ? 500 : 2000, 0.28, 0.6); if (kind === 'snot') tone('sine', 420, 90, 0.25, 0.4, 0.05); if (kind === 'chain') tone('sawtooth', 90, 160, 0.35, 0.25); if (kind === 'vending') for (let i = 0; i < 5; i++) tone('square', 700 + i * 190, 640 + i * 190, 0.07, 0.08, 0.05 + i * 0.05); },
  // Armour clatters off; the underwear leaves with a slide whistle.
  strip: (stage: number) => { tone('sawtooth', 190, 45, 0.3, 0.35); if (stage < 4) for (let i = 0; i < 4; i++) tone('square', 900 - i * 140, 500 - i * 60, 0.08, 0.09, 0.1 + i * 0.09); else { tone('sine', 500, 1700, 0.28, 0.2, 0.05); tone('sine', 1700, 300, 0.4, 0.2, 0.33); } },
  squirt: () => { hiss(2600, 0.13, 0.4); tone('sine', 900, 380, 0.12, 0.16); },
  dry: () => { tone('square', 190, 150, 0.05, 0.12); tone('square', 170, 130, 0.05, 0.1, 0.08); },
  kill: (kind: string, stomp: boolean) => { hiss(1200, 0.18, 0.5); if (stomp) { tone('sine', 200, 60, 0.12, 0.6); tone('square', 300, 900, 0.14, 0.1, 0.04); } if (kind === 'elf') tone('triangle', 1500, 700, 0.4, 0.25, 0.04); else if (kind === 'swarm') for (let i = 0; i < 4; i++) tone('square', 1300 + i * 160, 700, 0.07, 0.07, i * 0.04); else tone('sawtooth', 170, 70, 0.3, 0.3, 0.04); },
  alarm: () => { for (let i = 0; i < 3; i++) { tone('sawtooth', 420, 760, 0.26, 0.2, i * 0.42); tone('sawtooth', 760, 420, 0.16, 0.16, i * 0.42 + 0.26); } },
  power: () => { for (let i = 0; i < 6; i++) tone('square', 330 * 1.26 ** i, 345 * 1.26 ** i, 0.11, 0.1, i * 0.05); },
  fade: () => { for (let i = 0; i < 3; i++) tone('triangle', 620 / 1.3 ** i, 560 / 1.3 ** i, 0.12, 0.18, i * 0.09); },
  gun: () => hiss(2300 + Math.random() * 900, 0.07, 0.3),
  plate: () => { tone('sawtooth', 170, 45, 0.3, 0.35); for (let i = 0; i < 3; i++) tone('square', 700 - i * 140, 420 - i * 60, 0.08, 0.09, 0.1 + i * 0.09); },
  charged: () => { for (let i = 0; i < 4; i++) tone('square', 440 * 1.5 ** (i / 2), 450 * 1.5 ** (i / 2), 0.14, 0.12, i * 0.07); },
  special: (cls: string) => { if (cls === 'assault') { hiss(900, 0.5, 0.6); tone('sawtooth', 80, 420, 0.4, 0.3); } else if (cls === 'bulwark') { tone('sawtooth', 110, 220, 0.5, 0.4); hiss(400, 0.4, 0.5); } else if (cls === 'vanguard') { hiss(3000, 0.3, 0.4); tone('sine', 300, 1500, 0.5, 0.25); } else if (cls === 'heavy') tone('sawtooth', 60, 260, 0.6, 0.35); else if (cls === 'sniper') { hiss(2400, 0.7, 0.35); tone('sine', 900, 180, 0.6, 0.25); } else if (cls === 'techmarine') { tone('sine', 1800, 300, 0.45, 0.2); tone('sine', 110, 26, 0.5, 0.9, 0.5); hiss(300, 0.35, 0.7, 0.5, 'lowpass'); } else for (let i = 0; i < 3; i++) tone('sine', 1400, 1900, 0.16, 0.22, i * 0.14); },
  boom: () => { tone('sine', 150, 22, 0.9, 1); hiss(420, 0.9, 1, 0, 'lowpass'); for (let i = 0; i < 6; i++) hiss(700 + (i % 3) * 300, 0.18, 0.5, 0.05 + i * 0.06, 'lowpass'); },
  ghost: () => { tone('sine', 300, 760, 0.22, 0.14); hiss(1800, 0.16, 0.12); },
  jump2: () => { hiss(1100, 0.25, 0.4); tone('square', 340, 860, 0.18, 0.1); },
  slam: () => { tone('sine', 120, 24, 0.6, 1); hiss(240, 0.5, 0.9, 0, 'lowpass'); tone('square', 1500, 500, 0.16, 0.2, 0.03); tone('square', 600, 1700, 0.14, 0.14, 0.2); }, // boom, then squeak
  block: () => { for (const f of [310, 523, 1170]) tone('square', f, f * 0.98, 0.35, 0.12); hiss(3200, 0.15, 0.5); },
  ready: () => tone('triangle', 700, 1050, 0.18, 0.2),
  done: () => { for (let i = 0; i < 3; i++) tone('triangle', 620 / 1.3 ** i, 560 / 1.3 ** i, 0.12, 0.18, i * 0.09); },
  saved: () => { for (const f of [880, 1320, 1760]) tone('sine', f, f, 0.6, 0.16); hiss(5000, 0.25, 0.25); },
  clang: () => { for (const f of [213, 341, 587, 911]) tone('square', f, f * 0.97, 0.5, 0.12); hiss(2600, 0.3, 0.4); },
  fall: () => tone('triangle', 1500, 180, 1.2, 0.16),
  thud: () => { tone('sine', 110, 28, 0.5, 0.9); hiss(300, 0.4, 0.7, 0, 'lowpass'); },
  slip: () => tone('sine', 380, 1900, 0.9, 0.22),
  chomp: () => { tone('sawtooth', 130, 40, 0.18, 0.7); hiss(500, 0.12, 0.8); },
  burp: () => {
    if (!ctx) return;
    const t = ctx.currentTime + 0.55, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    const am = ctx.createOscillator(), ag = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(62, t + 0.9);
    am.type = 'square'; am.frequency.value = 27; ag.gain.value = 22; am.connect(ag).connect(o.frequency);
    f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(320, t); f.frequency.linearRampToValueAtTime(620, t + 0.35); f.frequency.linearRampToValueAtTime(240, t + 0.9);
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(1.3, t + 0.05); g.gain.setValueAtTime(1.3, t + 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    o.connect(f).connect(g).connect(out); o.start(t); am.start(t); o.stop(t + 1); am.stop(t + 1);
  },
};

/** Noises for the death scenes. */
export function cue(c: Cue) {
  if (c === 'burp') sfx.burp(); else if (c === 'chomp') sfx.chomp(); else if (c === 'thud') sfx.thud(); else if (c === 'clang') sfx.clang(); else if (c === 'fall') sfx.fall();
  else if (c === 'flush') { hiss(900, 2.0, 0.7); hiss(320, 2.2, 0.8, 0.1, 'lowpass'); tone('sine', 520, 60, 1.7, 0.3); for (let i = 0; i < 7; i++) tone('sine', 190 + (i % 3) * 60, 90, 0.12, 0.35, 1.3 + i * 0.13); }
  else if (c === 'mumble') for (let i = 0; i < 6; i++) tone('sawtooth', [98, 87, 104, 92, 82, 73][i], [92, 82, 98, 82, 73, 60][i], 0.17, 0.35, i * 0.18);
  else if (c === 'rumble') { hiss(180, 1.2, 1, 0, 'lowpass'); for (let i = 0; i < 9; i++) hiss(1500 + (i % 4) * 500, 0.05, 0.25, i * 0.11); }
  else if (c === 'pop') { tone('sine', 300, 1100, 0.1, 0.5); tone('square', 900, 1300, 0.08, 0.08, 0.06); }
  else if (c === 'slurp') { tone('sine', 160, 900, 0.5, 0.3); hiss(1400, 0.5, 0.25); }
  else if (c === 'stamp') { sfx.slam(); hiss(2500, 0.12, 0.6); }
  else if (c === 'boom') { tone('sine', 90, 20, 1, 1); hiss(260, 1, 1, 0, 'lowpass'); for (let i = 0; i < 6; i++) tone('square', 500 + i * 130, 300, 0.09, 0.08, 0.15 + i * 0.1); }
  else tone('sine', 1500, 700, 0.35, 0.16);
}

export function say(line: Line, delay = 0) {
  const b = voices.get(line); if (!ctx || !b) return;
  try { speaking?.stop(); } catch { /* already over */ }
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = line === 'scream' ? 1.1 : 0.8;
  s.connect(g).connect(out); s.start(ctx.currentTime + delay); speaking = s;
}
export function hush() { try { speaking?.stop(); } catch { /* already over */ } speaking = null; }
export function danger(v: number) { if (ctx) hum.gain.setTargetAtTime(0.05 + v * v * 0.75, ctx.currentTime, 0.08); }

// A small chase tune: walking bass, clicky drums, a silly two-bar tuba answer.
const BASS = [0, 0, 12, 0, 3, 3, 15, 3, 5, 5, 17, 5, 6, 6, 7, 10];
const LEAD = [24, -1, 27, 24, -1, 30, 29, 27, -1, 24, -1, 22, 24, -1, -1, -1];
// Every invader brings its own band: orcs stomp, elves are above all this, bugs scuttle.
const BANDS = {
  station: { key: 0, bass: BASS, lead: LEAD, wave: 'square', every: 2, drums: 4 },
  orcs: { key: -4, bass: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 6, 6, 5, 1], lead: [12, 12, -1, 12, 13, -1, 12, -1, 12, 12, -1, 18, 17, -1, 13, -1], wave: 'sawtooth', every: 1, drums: 2 },
  elves: { key: 3, bass: [0, 7, 12, 7, 0, 7, 12, 7, 8, 15, 20, 15, 7, 14, 19, 14], lead: [36, 39, 43, 39, 36, 39, 43, 48, 44, 39, 36, 39, 43, 38, 35, 38], wave: 'triangle', every: 1, drums: 8 },
  bugs: { key: -1, bass: [0, 1, 0, 1, 3, 1, 0, 1, 0, 1, 0, 1, 6, 5, 3, 1], lead: [24, -1, 25, -1, 24, -1, 30, -1, 25, -1, 24, -1, 31, 30, 25, 24], wave: 'square', every: 2, drums: 4 },
} as const;
let band: (typeof BANDS)[keyof typeof BANDS] = BANDS.station;
export function mood(who: 'orcs' | 'elves' | 'bugs' | null) { band = BANDS[who ?? 'station']; }
export function music(on: boolean) { playing = on; if (ctx) nextNote = ctx.currentTime + 0.05; step = 0; if (!on && ctx) danger(0); }
export function pump(speed: number) {
  if (!ctx || !playing || ctx.state !== 'running') return;
  tempo = 0.158 - 0.045 * Math.max(-1.6, Math.min(1, (speed - 13) / 14));
  if (nextNote < ctx.currentTime) nextNote = ctx.currentTime + 0.02;
  while (nextNote < ctx.currentTime + 0.12) {
    const at = nextNote - ctx.currentTime, i = step % 16, bar = Math.floor(step / 16) % 4, hz = (n: number) => 55 * 2 ** ((n + band.key) / 12);
    tone('sawtooth', hz(band.bass[i]), hz(band.bass[i]), tempo * 0.85, 0.4, at, musicBus);
    if (i % band.drums === 0) tone('sine', 140, 38, 0.13, 0.9, at, musicBus);
    if (i % 4 === 2) hiss(6000, 0.04, 0.3, at, 'highpass', musicBus);
    if (i % 8 === 4) hiss(1700, 0.12, 0.55, at, 'bandpass', musicBus);
    if (bar % 2 >= 2 - band.every && band.lead[i] >= 0) tone(band.wave, hz(band.lead[i]), hz(band.lead[i]), tempo * 0.9, 0.16, at, musicBus);
    nextNote += tempo; step++;
  }
}
