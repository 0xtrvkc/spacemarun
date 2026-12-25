// What he runs on. Each place has its own floor, painted once at load as one picture of 8.8 by 8.8
// metres, plus a handful of loose markings laid down at random so the picture never shows its edges.
// Colours are relative: mid grey leaves the place's own floor colour as it is.
import * as T from 'three';
import { RIB, field, world } from './surface';

const SIZE = 1024, LONG = 8.8, CREAM = '#ddd0b4';
type P = CanvasRenderingContext2D;
/** Draws on the colours and on the wetness (black = dry, white = mirror) in metres, x from -4.4 to 4.4. */
interface Brush { p: P; wet: P; rnd: () => number }
const dice = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
/** Again one length ahead and behind, so nothing is cut where the picture repeats. */
const loop = (p: P, draw: () => void) => { for (const y of [-LONG, 0, LONG]) { p.save(); p.translate(0, y); draw(); p.restore(); } };
const blob = (p: P, x: number, y: number, r: number, rnd: () => number, flat = 1) => { const n = 9, q = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, k = r * (0.65 + rnd() * 0.6); return [x + Math.cos(a) * k, y + Math.sin(a) * k * flat]; }); p.beginPath(); for (let i = 0; i <= n; i++) { const a = q[i % n], b = q[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (i) p.quadraticCurveTo(a[0], a[1], mx, my); else p.moveTo(mx, my); } p.fill(); };
const LINES = [-3.3, -1.1, 1.1, 3.3];
const fill = (p: P, c: string, x = -4.4, y = 0, w = LONG, h = LONG) => { p.fillStyle = c; p.fillRect(x, y, w, h); };
const lines = (p: P, w = 0.1, c = CREAM) => { for (const x of LINES) fill(p, c, x - w / 2, 0, w); };
/** Puddles: darker, and shiny. */
const puddles = (b: Brush, n: number, colour: string, big: number) => { for (let i = 0; i < n; i++) { const x = b.rnd() * 8 - 4, y = b.rnd() * LONG, r = big * (0.4 + b.rnd() * 0.6), seed = 1 + Math.floor(b.rnd() * 1e6); b.p.fillStyle = colour; loop(b.p, () => blob(b.p, x, y, r, dice(seed), 1.5)); b.wet.fillStyle = '#fff'; loop(b.wet, () => blob(b.wet, x, y, r * 0.96, dice(seed), 1.5)); } };

const PAINT: ((b: Brush) => void)[] = [
  // Station: steel plates, bolted down, with seams full of muck and the odd puddle of something.
  (b) => {
    const { p, wet, rnd } = b; fill(p, '#808080'); fill(wet, '#505050');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 108 + rnd() * 40; fill(p, `rgb(${v},${v},${v})`, i * 2.2 - 4.4, j * 2.2, 2.2, 2.2); }
    for (let i = 0; i < 40; i++) { p.fillStyle = `rgba(${rnd() < 0.4 ? '70,44,28' : '22,22,24'},${0.05 + rnd() * 0.13})`; const x = rnd() * 8.8 - 4.4, y = rnd() * 8.8, r = 0.2 + rnd() * 0.8, sd = 3 + i * 7; loop(p, () => blob(p, x, y, r, dice(sd), 1.6)); }
    for (let i = 0; i <= 4; i++) { const x = i * 2.2 - 4.4, y = i * 2.2; for (const [o, w, c] of [[-0.05, 0.1, 'rgba(20,18,18,.35)'], [-0.014, 0.028, '#0e0e10'], [0.016, 0.01, '#b0b0b0']] as const) { fill(p, c, x + o, 0, w); loop(p, () => fill(p, c, -4.4, y + o, LONG, w)); } for (let k = 0; k < 20; k++) for (const s of [-0.12, 0.12]) { const q = k * 0.44 + 0.22; for (const [bx, by] of [[x + s, q], [q - 4.4, (y + s + LONG) % LONG]]) { p.fillStyle = '#202022'; p.beginPath(); p.arc(bx, by + 0.008, 0.034, 0, 7); p.fill(); p.fillStyle = '#a8a8a8'; p.beginPath(); p.arc(bx, by - 0.004, 0.024, 0, 7); p.fill(); } } }
    puddles(b, 5, 'rgba(40,38,40,.45)', 0.7);
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { p.fillStyle = i % 2 ? '#a8812f' : '#3c3c3e'; const y = i * 0.55, x = s * 3.42, o = s * 0.62; p.beginPath(); p.moveTo(x, y); p.lineTo(x + o, y + 0.45); p.lineTo(x + o, y + 1); p.lineTo(x, y + 0.55); p.fill(); }
  },
  // Cathedral: marble squares, and a long worn carpet up the middle.
  ({ p, wet, rnd }) => {
    fill(wet, '#aaa');
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const x = i * 1.1 - 4.4, y = j * 1.1, v = (i + j) % 2 ? 150 : 74, t = v + rnd() * 16 - 8; fill(p, `rgb(${t},${t * 0.97},${t * 1.04})`, x, y, 1.1, 1.1);
      p.save(); p.beginPath(); p.rect(x, y, 1.1, 1.1); p.clip(); p.strokeStyle = v > 100 ? 'rgba(80,72,96,.5)' : 'rgba(170,160,190,.35)';
      for (let k = 0; k < 3; k++) { p.lineWidth = 0.008 + rnd() * 0.016; p.beginPath(); let a = x + rnd() * 1.1, c = y; p.moveTo(a, c); while (c < y + 1.1) { a += rnd() * 0.36 - 0.2; c += 0.08 + rnd() * 0.12; p.lineTo(a, c); } p.stroke(); }
      p.restore(); p.strokeStyle = '#2a2632'; p.lineWidth = 0.03; p.strokeRect(x, y, 1.1, 1.1);
    }
    fill(p, '#6a4c86', -0.8, 0, 1.6); fill(wet, '#000', -0.8, 0, 1.6); for (const s of [-1, 1]) { fill(p, '#a8906a', s * 0.7 - 0.035, 0, 0.07); fill(p, '#48305f', s * 0.8 - 0.02, 0, 0.04); }
    for (let i = 0; i < 8; i++) { p.save(); p.translate(0, i * 1.1 + 0.55); p.rotate(0.785); p.strokeStyle = '#8f73a8'; p.lineWidth = 0.05; p.strokeRect(-0.26, -0.26, 0.52, 0.52); fill(p, '#8f73a8', -0.08, -0.08, 0.16, 0.16); p.restore(); }
    lines(p, 0.09);
  },
  // City: wet asphalt, patched and cracked, with dashed lanes and a double line at the kerb.
  (b) => {
    const { p, wet, rnd } = b; fill(p, '#62656c'); fill(wet, '#444');
    for (let i = 0; i < 1800; i++) { const v = 70 + rnd() * 110; fill(p, `rgba(${v},${v},${v},.5)`, rnd() * 8.8 - 4.4, rnd() * 8.8, 0.02 + rnd() * 0.03, 0.02 + rnd() * 0.03); }
    for (const [x, y, w, h] of [[-3, 0.8, 1.5, 2.6], [0.2, 4.6, 0.7, 3.1], [1.5, 1.6, 1.4, 1.2], [-1, 6.6, 0.9, 1.3]]) { fill(p, '#4a4c54', x, y, w, h); p.strokeStyle = '#34353c'; p.lineWidth = 0.05; p.strokeRect(x, y, w, h); }
    p.strokeStyle = '#2c2d33'; for (let k = 0; k < 9; k++) { const x0 = rnd() * 8 - 4, y0 = rnd() * 8, sd = 5 + k * 31; loop(p, () => { const r = dice(sd); let x = x0, y = y0; p.lineWidth = 0.022; p.beginPath(); p.moveTo(x, y); for (let i = 0; i < 9; i++) { x += r() * 0.5 - 0.25; y += r() * 0.4 - 0.05; p.lineTo(x, y); } p.stroke(); }); }
    puddles(b, 6, '#4c505a', 0.6); for (const x of LINES) for (let j = 0; j < 4; j++) fill(p, '#dcdcd6', x - 0.06, j * 2.2, 0.12, Math.abs(x) > 2 ? 2.2 : 1.45);
    for (const s of [-1, 1]) for (const x of [3.55, 3.75]) fill(p, '#b89a52', s * x - 0.035, 0, 0.07);
  },
  // Bakery: one endless waffle, with syrup in some of the holes.
  ({ p, wet, rnd }) => {
    fill(p, '#a67a4e'); fill(wet, '#222');
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
      const x = i * 0.55 - 4.4 + 0.075, y = j * 0.55 + 0.075, w = 0.4, syrup = rnd() < 0.2, g = p.createLinearGradient(0, y, 0, y + w); g.addColorStop(0, '#442a18'); g.addColorStop(0.45, '#6d4627'); g.addColorStop(1, '#8c5f38');
      p.fillStyle = g; p.beginPath(); p.roundRect(x, y, w, w, 0.07); p.fill(); if (syrup) { p.fillStyle = '#4a2410'; p.beginPath(); p.roundRect(x + 0.02, y + 0.02, w - 0.04, w - 0.04, 0.06); p.fill(); wet.fillStyle = '#fff'; wet.beginPath(); wet.roundRect(x, y, w, w, 0.07); wet.fill(); }
    }
    for (let i = 0; i < 26; i++) { p.fillStyle = `rgba(60,32,14,${0.1 + rnd() * 0.16})`; const x = rnd() * 8.8 - 4.4, y = rnd() * 8.8, r = 0.3 + rnd() * 0.7, sd = 3 + i * 7; loop(p, () => blob(p, x, y, r, dice(sd))); }
    lines(p, 0.13, '#eadfc8');
  },
  // Trench: mud, boot prints and puddles, with duckboards laid down every lane.
  (b) => {
    const { p, wet, rnd } = b; fill(p, '#6b6156'); fill(wet, '#333');
    for (let i = 0; i < 90; i++) { p.fillStyle = rnd() < 0.5 ? 'rgba(52,42,32,.35)' : 'rgba(150,134,112,.22)'; const x = rnd() * 8.8 - 4.4, y = rnd() * 8.8, r = 0.12 + rnd() * 0.5, sd = 3 + i * 7; loop(p, () => blob(p, x, y, r, dice(sd))); }
    puddles(b, 9, '#3d3a38', 0.55);
    for (const lane of [-2.2, 0, 2.2]) {
      for (const s of [-0.5, 0.5]) fill(p, '#3e3226', lane + s - 0.06, 0, 0.12);
      for (let j = 0; j < 22; j++) { if (rnd() < 0.09) continue; const v = 96 + rnd() * 50, y = j * 0.4 + 0.05; p.save(); p.translate(lane + rnd() * 0.08 - 0.04, y + 0.13); p.rotate(rnd() * 0.08 - 0.04); fill(p, '#2c241b', -0.74, -0.16, 1.48, 0.32); fill(p, `rgb(${v},${v * 0.88},${v * 0.7})`, -0.72, -0.13, 1.44, 0.26); for (let k = 0; k < 4; k++) fill(p, 'rgba(50,38,26,.4)', -0.72 + rnd() * 0.5, -0.11 + k * 0.06, 0.4 + rnd() * 0.5, 0.013); for (const s of [-0.5, 0.5]) { p.fillStyle = '#2e2a28'; p.beginPath(); p.arc(s, 0, 0.025, 0, 7); p.fill(); } p.restore(); }
    }
    for (const x of LINES) for (let j = 0; j < 44; j++) { p.save(); p.translate(x, j * 0.2 + 0.1); p.rotate(0.5); p.fillStyle = j % 2 ? '#ded6c6' : '#bdb4a4'; p.beginPath(); p.ellipse(0, 0, 0.05, 0.13, 0, 0, 7); p.fill(); p.restore(); } // rope
  },
  // Gulp: folds of gut, bumps and veins, wet all over.
  ({ p, wet, rnd }) => {
    fill(wet, '#ccc'); const wave = (x: number, j: number) => Math.sin(x * 1.4 + j) * 0.12 + Math.sin(x * 3.1 + j * 2.3) * 0.05;
    for (let j = -1; j < 17; j++) { const k = (j + 16) % 16, y = j * 0.55, g = p.createLinearGradient(0, y - 0.15, 0, y + 0.7); g.addColorStop(0, '#4c2c40'); g.addColorStop(0.35, '#85566c'); g.addColorStop(0.75, '#a4748a'); g.addColorStop(1, '#6b4256'); p.fillStyle = g; p.beginPath(); p.moveTo(-4.4, y + 1); for (let x = -4.4; x <= 4.41; x += 0.2) p.lineTo(x, y + wave(x, k)); p.lineTo(4.4, y + 1); p.fill(); p.strokeStyle = '#3c2032'; p.lineWidth = 0.035; p.stroke(); }
    for (let i = 0; i < 150; i++) { const x = rnd() * 8.8 - 4.4, y = rnd() * 8.8, r = 0.03 + rnd() * 0.07; loop(p, () => { p.fillStyle = '#5a3348'; p.beginPath(); p.arc(x, y - r * 0.25, r * 1.15, 0, 7); p.fill(); p.fillStyle = '#b98a9c'; p.beginPath(); p.arc(x, y + r * 0.1, r * 0.8, 0, 7); p.fill(); }); }
    p.strokeStyle = 'rgba(74,58,120,.6)'; p.lineCap = 'round'; for (let k = 0; k < 8; k++) { const x0 = rnd() * 8 - 4, y0 = rnd() * 8, sd = 11 + k * 17; loop(p, () => { const r = dice(sd); let x = x0, y = y0; for (let i = 0; i < 10; i++) { p.lineWidth = 0.075 - i * 0.006; p.beginPath(); p.moveTo(x, y); x += r() * 0.5 - 0.25; y += 0.1 + r() * 0.2; p.lineTo(x, y); p.stroke(); } }); }
    for (const x of LINES) for (const [w, c] of [[0.2, '#4a2c3e'], [0.12, '#fff2e6']] as const) { p.strokeStyle = c; p.lineWidth = w; p.beginPath(); for (let y = -0.2; y <= 9; y += 0.1) p.lineTo(x + Math.sin((y / LONG) * 6.283 * 4) * 0.045, y); p.stroke(); }
  },
];
let grain: Float32Array | null = null;
const canvas = (w: number, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true })!; };
/** Paints one floor: colour, with the light on its bumps already in it, and wetness in the fourth channel. */
export function floor(place: number): T.Texture {
  const p = canvas(SIZE), wet = canvas(SIZE / 4); for (const c of [p, wet]) { const k = c.canvas.width / LONG; c.setTransform(k, 0, 0, k, 4.4 * k, 0); } PAINT[place]({ p, wet, rnd: dice(place * 97 + 13) });
  const n = SIZE, px = p.getImageData(0, 0, n, n).data, w = wet.getImageData(0, 0, n / 4, n / 4).data, out = new Uint8Array(n * n * 4), G = (grain ??= field(256, 24, 4, 61)), lum = new Uint8Array(n * n), bump = place ? 0.0042 : 0.002, rough = place ? 0.5 : 0; for (let i = 0; i < n * n; i++) lum[i] = (px[i * 4] + px[i * 4 + 1] * 2 + px[i * 4 + 2]) >> 2;
  for (let y = 0; y < n; y++) { const up = ((y + 2) & (n - 1)) * n, down = ((y - 2) & (n - 1)) * n; for (let x = 0; x < n; x++) {
    const i = y * n + x, l = x > 1 ? i - 2 : i, r = x < n - 2 ? i + 2 : i, k = Math.max(0.5, Math.min(1.45, 1 + (lum[up + x] - lum[down + x]) * bump + (lum[r] - lum[l]) * bump * 0.7)) * (1 + (G[((y >> 1) & 255) * 256 + ((x >> 1) & 255)] - 0.5) * rough), j = i * 4;
    out[j] = Math.min(255, px[j] * k); out[j + 1] = Math.min(255, px[j + 1] * k); out[j + 2] = Math.min(255, px[j + 2] * k); out[j + 3] = w[((y >> 2) * (n / 4) + (x >> 2)) * 4];
  } }
  const t = new T.DataTexture(out, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------------------------------------------------------------- loose markings
/** Size in metres, whether it may lie at any angle, and the drawing, in a square from -1 to 1. wide = across all lanes. */
interface Print { w: number; h: number; spin?: boolean; wide?: boolean; draw: (p: P, rnd: () => number) => void }
const text = (p: P, lines: string[], colour = CREAM) => { p.fillStyle = colour; p.textAlign = 'center'; p.textBaseline = 'middle'; lines.forEach((l, i) => { p.save(); p.scale(0.01, 0.01); p.font = '100px "Bowlby One", "Arial Black", sans-serif'; const s = Math.min(1.9 / lines.length, 180 / p.measureText(l).width); p.translate(0, (i - (lines.length - 1) / 2) * (190 / lines.length)); p.scale(180 / p.measureText(l).width, s); p.fillText(l, 0, 4); p.restore(); }); };
const dot = (p: P, x: number, y: number, r: number, c: string, ry = r) => { p.fillStyle = c; p.beginPath(); p.ellipse(x, y, r, ry, 0, 0, 7); p.fill(); };
const splat = (c: string, n = 14): Print['draw'] => (p, r) => { p.fillStyle = c; blob(p, 0, 0, 0.62, r); for (let i = 0; i < n; i++) dot(p, r() * 1.8 - 0.9, r() * 1.8 - 0.9, 0.02 + r() * 0.06, c); };
const boots = (c: string): Print['draw'] => (p) => { for (let i = 0; i < 6; i++) { const x = i % 2 ? 0.3 : -0.3, y = 0.82 - i * 0.33; dot(p, x, y - 0.06, 0.12, c, 0.11); dot(p, x, y + 0.1, 0.09, c, 0.06); } };
const sheet = (p: P, x: number, y: number, a: number) => { p.save(); p.translate(x, y); p.rotate(a); fill(p, 'rgba(20,16,26,.45)', -0.24, -0.31, 0.52, 0.68); fill(p, '#cfc7b4', -0.27, -0.35, 0.54, 0.7); for (let i = 0; i < 6; i++) fill(p, '#77707c', -0.2, -0.26 + i * 0.09, i % 3 === 2 ? 0.22 : 0.4, 0.03); p.restore(); };
const PRINTS: Print[][] = [
  [{ w: 1.8, h: 2.2, draw: (p) => text(p, ['MIND', 'THE', 'WORM']) }, { w: 1.7, h: 1.2, draw: (p) => text(p, ['THIS IS', 'FLOOR']) }, { w: 1.9, h: 1.9, spin: true, draw: splat('rgba(24,22,26,.7)') }, { w: 1.4, h: 2.6, draw: (p) => { p.fillStyle = '#c9a75a'; p.beginPath(); for (const [x, y] of [[0, -0.95], [0.8, -0.2], [0.3, -0.2], [0.3, 0.95], [-0.3, 0.95], [-0.3, -0.2], [-0.8, -0.2]]) p.lineTo(x, y); p.fill(); } }],
  [{ w: 1.9, h: 1.9, spin: true, draw: (p, r) => { for (let i = 0; i < 6; i++) sheet(p, r() * 1.2 - 0.6, r() * 1.1 - 0.55, r() * 6); } }, { w: 2, h: 2.6, draw: (p, r) => { const c = ['#4a6fae', '#8a5aa0', '#a5708a', '#b8a070', '#5a8a9a']; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { if (Math.hypot((i - 2) / 2.4, Math.max(0, 2.4 - j) / 2.8) > 1) continue; p.globalAlpha = 0.5; fill(p, c[Math.floor(r() * 5)], i * 0.36 - 0.9, j * 0.27 - 0.94, 0.33, 0.24); } } }, { w: 1.7, h: 1.7, spin: true, draw: splat('rgba(22,20,44,.9)', 22) }, { w: 2, h: 2, draw: (p) => { dot(p, 0, 0, 0.95, '#a08a64'); dot(p, 0, 0, 0.88, '#3c3450'); p.fillStyle = '#d8d2c6'; blob(p, 0, 0, 0.62, dice(5)); dot(p, 0.05, 0, 0.26, '#c99a4a'); } }],
  [{ w: 6.4, h: 2.4, wide: true, draw: (p) => { for (let i = 0; i < 9; i++) fill(p, '#c9c9c4', i * 0.222 - 0.97, -0.95, 0.12, 1.9); } }, { w: 1.4, h: 1.4, spin: true, draw: (p) => { dot(p, 0, 0, 0.95, '#26272c'); dot(p, 0, 0, 0.86, '#6b6862'); for (let i = -3; i < 4; i++) for (let j = -3; j < 4; j++) if (i * i + j * j < 12) fill(p, '#34343a', i * 0.21 - 0.07, j * 0.21 - 0.07, 0.14, 0.14); } }, { w: 1.7, h: 2.8, draw: (p) => text(p, ['BUS', 'LATE'], '#cfcfca') }, { w: 1.7, h: 2.8, draw: (p) => text(p, ['TOO', 'SLOW'], '#cfcfca') }],
  [{ w: 1.6, h: 1.5, spin: true, draw: (p) => { p.fillStyle = 'rgba(214,176,96,.55)'; blob(p, 0, 0, 0.8, dice(9)); fill(p, '#a98a4c', -0.42, -0.36, 0.84, 0.8); fill(p, '#e2cf94', -0.42, -0.42, 0.84, 0.76); } }, { w: 2.4, h: 2.4, spin: true, draw: (p, r) => { for (let i = 0; i < 40; i++) { const a = r() * 6.3, d = r() * 0.6; p.fillStyle = 'rgba(238,230,214,.16)'; blob(p, Math.cos(a) * d, Math.sin(a) * d, 0.3, r); } } }, { w: 2, h: 2.6, spin: true, draw: splat('rgba(52,22,8,.88)', 18) }, { w: 1.5, h: 2.6, draw: boots('rgba(238,230,214,.75)') }],
  [{ w: 2, h: 2.4, spin: true, draw: splat('rgba(38,34,34,.85)', 20) }, { w: 1.5, h: 2.7, draw: boots('rgba(36,28,20,.8)') }, { w: 1.8, h: 1.2, spin: true, draw: (p) => { fill(p, '#2c241b', -0.95, -0.85, 1.9, 1.75); fill(p, '#a98f68', -0.92, -0.9, 1.84, 1.7); text(p, ['MORE', 'MUD'], '#40301f'); } }, { w: 1.1, h: 1.3, spin: true, draw: (p) => { fill(p, 'rgba(30,24,18,.5)', -0.8, -0.8, 1.7, 1.75); fill(p, '#d3c8ae', -0.88, -0.9, 1.7, 1.75); p.save(); p.scale(0.75, 0.75); text(p, ['DEAR MUM', 'MUD.', 'LOVE, BOB'], '#5a4a3a'); p.restore(); } }],
  [{ w: 1.8, h: 2.2, spin: true, draw: (p, r) => { splat('rgba(140,122,58,.75)', 12)(p, r); for (let i = 0; i < 8; i++) dot(p, r() * 0.8 - 0.4, r() * 0.8 - 0.4, 0.04 + r() * 0.05, 'rgba(206,194,128,.8)'); } }, { w: 1.2, h: 2.2, spin: true, draw: (p) => { fill(p, '#dccbb8', -0.05, -0.6, 0.1, 1.4); for (let i = 0; i < 6; i++) { const w = 0.62 - i * 0.07; fill(p, '#dccbb8', -w, -0.3 + i * 0.18, w * 2, 0.06); } dot(p, 0, -0.68, 0.34, '#dccbb8', 0.24); dot(p, 0.1, -0.7, 0.07, '#3c2032', 0.05); p.fillStyle = '#dccbb8'; p.beginPath(); p.moveTo(0, 0.7); p.lineTo(0.5, 0.97); p.lineTo(-0.5, 0.97); p.fill(); } }, { w: 1.7, h: 1.1, spin: true, draw: (p) => { fill(p, '#3c2032', -0.95, -0.85, 1.9, 1.75); fill(p, '#cbb9ae', -0.92, -0.9, 1.84, 1.7); text(p, ['WAY OUT', '(MAYBE)'], '#6b3a50'); } }, { w: 1.5, h: 1.5, draw: (p, r) => { p.fillStyle = '#6a5a94'; blob(p, 0, 0, 0.8, r); p.fillStyle = '#8f80b4'; blob(p, 0, -0.04, 0.62, r); for (const s of [-1, 1]) { dot(p, s * 0.2, -0.12, 0.12, '#eee4da'); dot(p, s * 0.2, -0.08, 0.055, '#2a1c36'); } p.strokeStyle = '#2a1c36'; p.lineWidth = 0.05; p.beginPath(); p.arc(0, 0.1, 0.2, 0.3, 2.8); p.stroke(); } }],
];
const CELL = 256, MAX = 14;
function atlas() {
  const c = document.createElement('canvas'); c.width = CELL * 4; c.height = CELL * PRINTS.length; const p = c.getContext('2d')!, t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4;
  const write = () => { p.clearRect(0, 0, c.width, c.height); PRINTS.forEach((row, r) => row.forEach((q, k) => { p.save(); p.beginPath(); p.rect(k * CELL, r * CELL, CELL, CELL); p.clip(); p.translate((k + 0.5) * CELL, (r + 0.5) * CELL); p.scale(CELL / 2 - 4, CELL / 2 - 4); q.draw(p, dice(r * 31 + k * 7 + 3)); p.restore(); })); t.needsUpdate = true; };
  write(); document.fonts.load('64px "Bowlby One"').then(write, () => {}); return t;
}
/** The markings, all in one draw. Lit like the floor they lie on. */
export class Prints {
  readonly mesh: T.InstancedMesh; private cell: T.InstancedBufferAttribute; private m = new T.Matrix4(); private q = new T.Quaternion(); private e = new T.Euler(); private at = new T.Vector3(); private size = new T.Vector3();
  constructor() {
    const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); this.cell = new T.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); g.setAttribute('aCell', this.cell);
    this.mesh = new T.InstancedMesh(g, new T.ShaderMaterial({
      uniforms: { map: { value: atlas() }, uLamp: world.uLamp, uSky: world.uSky, uGround: world.uGround, uFog: world.uFog, uRib: world.uRib }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      vertexShader: `attribute vec2 aCell; varying vec2 vU; varying vec3 vP; void main() { vU = (vec2(aCell.x, ${PRINTS.length - 1}.0 - aCell.y) + uv) / vec2(4.0, ${PRINTS.length}.0); vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 uLamp, uSky, uGround, uFog; uniform float uRib; varying vec2 vU; varying vec3 vP; void main() { vec4 t = texture2D(map, vU); if (t.a < 0.02) discard; float d = (fract((vP.z - uRib) / ${RIB}.0 + 0.5) - 0.5) * ${RIB}.0; vec3 c = t.rgb * t.rgb * (vec3(2.1, 2.0, 1.85) * 0.4 + uLamp * (1.25 / (1.0 + d * d * 0.13)) + mix(uGround, uSky, 0.9)) * 0.3; c = (c * (2.31 * c + 0.03)) / (c * (2.24 * c + 0.54) + 0.14); gl_FragColor = vec4(mix(sqrt(clamp(c, 0.0, 1.0)), uFog, smoothstep(24.0, 112.0, distance(vP, cameraPosition))), t.a * 0.85); }`,
    }), MAX); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = -3;
  }
  /** One marking about every nine metres, which one and where depending only on the run and the spot. */
  lay(place: number, seed: number, dist: number, level: (z: number) => number, bare: (z: number) => boolean) {
    let n = 0; for (let k = Math.floor(dist / 9) - 1; n < MAX && k * 9 < dist + 95; k++) {
      let r = Math.imul(k + 7, 2654435761) ^ seed; r = Math.imul(r ^ (r >>> 15), 2246822519) >>> 0; const i = ((k + seed) >>> 0) % 5 === 4 ? r % 4 : ((k >>> 0) + (r % 2)) % 4, q = PRINTS[place][i], z = k * 9 + ((r >>> 5) % 50) / 10, far = q.h / 2 + 0.5;
      if (k < 0 || (r >>> 13) % 7 === 0 || bare(z - far) || bare(z + far)) continue;
      this.m.compose(this.at.set(q.wide ? 0 : (((r >>> 9) % 3) - 1) * 2.2, level(z) + 0.012, dist - z), this.q.setFromEuler(this.e.set(0, q.spin ? ((r >>> 17) % 628) / 100 : 0, 0)), this.size.set(q.w, 1, q.h)); this.mesh.setMatrixAt(n, this.m); this.cell.setXY(n++, i, place);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = this.cell.needsUpdate = true;
  }
}
