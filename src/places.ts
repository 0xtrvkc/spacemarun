// Where he is. Every fall down the hole ends somewhere new. A place is only scenery: a frame that
// repeats every nine metres, things to look at outside it, one landmark, signs and colours. It uses
// the same handful of draw calls as the station does, and swaps while he is in the cave.
import * as T from 'three';
import { C, box, card, drum, mat, part, partsOf, pip, rod } from './build';
import { order } from './order';
import type { Finish } from './surface';
import { holeFrom } from './sim';

type Spec = [g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, sx?: number, sy?: number, sz?: number, rx?: number, ry?: number, rz?: number];
const make = (specs: Spec[]) => { if (!specs.length) return box; const to = new T.Group(); for (const [g, m, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0] of specs) { const p = part(g, m, x, y, z, sx, sy, sz); p.rotation.set(rx, ry, rz); to.add(p); } return partsOf(to); };
/** The same thing on both sides. s: -1 left, 1 right. */
const both = (f: (s: number) => Spec[]): Spec[] => [...f(-1), ...f(1)];
const many = (n: number, f: (i: number, r: () => number) => Spec[]): Spec[] => { let s = n * 7 + 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 4; i++) r(); return Array.from({ length: n }, (_, i) => f(i, r)).flat(); };
const lit = (hex: number, glow = 1) => mat(hex, { glow, rough: 0.3, wear: 0 }), dull = (hex: number, o: Partial<Finish> = {}) => mat(hex, { rough: 0.85, metal: 0, wear: 0.2, ...o }), iron = mat(0x5a5e68, { rough: 0.5, metal: 0.9, wear: 0.5 }), brass = mat(C.brass), INK = mat(0x1a1218), WHITE = mat(0xffffff), YOLK = mat(0xffc21a, { rough: 0.25, wear: 0 });
/** Rounded things, with as few corners as they get away with: there are hundreds. */
const ball = new T.SphereGeometry(0.5, 11, 7), bead = new T.SphereGeometry(0.5, 9, 6), arch = new T.TorusGeometry(4.15, 0.24, 5, 14, Math.PI);
const spike = new T.ConeGeometry(0.5, 1, 6), hoop = new T.TorusGeometry(0.5, 0.06, 5, 14);
/** A fried egg, facing the track. */
const egg = (x: number, y: number, z: number, r: number, ry: number): Spec[] => [[bead, WHITE, x, y, z, r * 2, r * 1.7, 0.12, 0, ry], [bead, YOLK, x + Math.sin(ry) * 0.06, y + r * 0.08, z + Math.cos(ry) * 0.06, r * 0.8, r * 0.8, 0.22, 0, ry]];

export interface Look { sky: number; pillar: number; wall: number; floor: number; lamp: number; air: number; bounce: number }
export interface Kit { pillars: T.BufferGeometry; roof: T.BufferGeometry; walls: T.BufferGeometry; outer: T.BufferGeometry[]; landmark: T.BufferGeometry }
export interface Place {
  name: string; shout: string; signs: string[]; look: Look;
  /** Stars and a planet to look at. */
  sky: boolean;
  /** Colour of the signs: board, then letters. */
  board: [string, string];
  build: (() => T.BufferGeometry)[];
}
const place = (p: Omit<Place, 'build'>, pillars: () => Spec[], roof: () => Spec[], walls: () => Spec[], landmark: () => Spec[], outer: (() => Spec[])[]): Place => ({ ...p, build: [pillars, roof, walls, landmark, ...outer].map((f) => () => make(f())) });

// ---------------------------------------------------------------- 0. the station itself. Its frame is in view.ts
const crate = (x: number, y: number, z: number, hex: number, w = 3, h = 2.6): Spec[] => [[box, mat(hex, { rough: 0.6, metal: 0.4, wear: 1 }), x, y, z, w, h, 7.6], ...many(6, (i): Spec[] => [[box, mat(hex, { rough: 0.7, metal: 0.4, wear: 1 }), x - Math.sign(x) * (w / 2 + 0.04), y, z - 3.2 + i * 1.28, 0.1, h * 0.92, 0.3]])];
const STATION = place({
  name: 'The Station', shout: 'BACK AT THE STATION! NOTHING WAS CLEANED!', sky: true, board: ['#f2b51d', '#17120f'], look: { sky: 0x0e0c1c, pillar: 0xb5492c, wall: 0xb8ae98, floor: 0x5d6770, lamp: 0xffe2b8, air: 0x4a5a86, bounce: 0x3a2c30 },
  signs: ['DAYS SINCE LAST INVASION: 0', 'NO RUNNING', 'LOST A PLANET? FILL IN FORM 7', 'WORM? WHAT WORM?'],
}, () => [], () => [], () => [],
() => [[drum, mat(0xd8d2c4, { wear: 1 }), 15, 7, 0, 7, 22, 7], [spike, mat(0xb5492c), 15, 21.5, 0, 7, 7, 7], ...egg(12.4, 10, 2.4, 1.7, -0.8), ...many(3, (i): Spec[] => [[box, mat(0xb5492c), 15 + Math.sin(i * 2.1) * 4, -1, Math.cos(i * 2.1) * 4, 0.5, 7, 3, 0, i * 2.1]]), [box, lit(0x6ff2e4), 11.6, 14.5, 0, 0.2, 1.4, 2.4], [drum, iron, 15, -5, 0, 5, 3, 5]], // a rocket that never left
[
  () => [...crate(9, -1.5, 0, 0x2f6f8f), ...crate(12.4, -1.5, 0, 0xb5492c), ...crate(10.2, 1.2, 0, 0xd9a441), [box, iron, 10, -3.2, 0, 9, 0.5, 9]],
  () => [[rod, iron, 9, 0, 0, 0.5, 12, 0.5], [bead, mat(0xd8d2c4), 9, 6.6, 0, 5, 5, 1.2, -0.5, -0.7], [rod, iron, 8.3, 7.3, 1, 0.16, 2.6, 0.16, 1.1, -0.7], [pip, lit(0xff5a36), 7.7, 7.9, 2.1, 0.5, 0.5, 0.5]],
  () => [[rod, iron, 7.5, -1, 0, 1.4, 9, 1.4, Math.PI / 2], [rod, mat(0x8a3a22), 9.3, -0.4, 0, 1, 9, 1, Math.PI / 2], [box, iron, 8.4, -2, 0, 4, 0.4, 0.8]],
]);

// ---------------------------------------------------------------- 1. a church the size of a town, for worshipping forms
const stone = dull(0x8d8794, { rough: 0.7 }), stoneDark = dull(0x5f5a6b), wood = dull(0x6b4a30, { rough: 0.7, wear: 0.4 }), GLASS = [0xd8322b, 0x2b62ff, 0xffc21a, 0x1fa39a, 0x9b3f8f].map((c) => lit(c, 0.75));
const candle = (x: number, y: number, z: number, h: number, w = 0.14): Spec[] => [[rod, mat(0xfff3d6), x, y + h / 2, z, w, h, w], [pip, lit(0xffb040), x, y + h + w * 0.7, z, w * 0.8, w * 1.8, w * 0.8]];
const CATHEDRAL = place({
  name: 'Cathedral of Paperwork', shout: 'HOLY PAPERWORK! WHISPER WHILE SCREAMING!', sky: true, board: ['#6b1220', '#ffe2a0'], look: { sky: 0x120b20, pillar: 0xffffff, wall: 0xffffff, floor: 0x77707f, lamp: 0xffd08a, air: 0x54488a, bounce: 0x3a2836 },
  signs: ['BLESSED ARE THE STAPLERS', 'QUEUE HERE. 400 YEARS', 'THOU SHALT SIGN IN TRIPLICATE', 'PRAY FOR MORE INK'],
}, () => both((s) => [ // pillars made of filing cabinets
  [box, stone, s * 4.2, 0.15, 0, 1.1, 0.3, 1.3], ...[0, 1, 2, 3].flatMap((i): Spec[] => [[box, mat([0x4f6b5a, 0x5a6f80, 0x7a6a4a, 0x4f6b5a][i], { rough: 0.5, metal: 0.5, wear: 1 }), s * 4.2, 0.85 + i * 1.06, 0, 0.84, 1.02, 0.95], [box, brass, s * 3.75, 0.95 + i * 1.06, 0, 0.06, 0.08, 0.34], [box, mat(0xfff6e0), s * 3.77, 1.16 + i * 1.06, 0, 0.03, 0.16, 0.3]]),
  [box, mat(0xfff6e0), s * 3.72, 2.5, 0.2, 0.34, 0.02, 0.5, 0, 0, s * 0.4], [box, mat(0xfff6e0), s * 3.7, 3.55, -0.15, 0.4, 0.02, 0.4, 0, 0, s * -0.3], [box, stone, s * 4.2, 4.95, 0, 1.0, 0.24, 1.15], [box, stone, s * 4.2, 5.25, 0, 0.7, 0.4, 0.8]]),
() => [ // a pointed arch, and a wheel of candles
  ...both((s) => [[box, stone, s * 3.65, 0.5, 0, 0.45, 2.0, 0.6, 0, 0, s * 0.42], [box, stone, s * 2.45, 1.9, 0, 0.42, 2.0, 0.55, 0, 0, s * 0.85], [box, stone, s * 0.85, 2.85, 0, 0.4, 2.0, 0.5, 0, 0, s * 1.12]]), [bead, brass, 0, 3.15, 0, 0.6, 0.6, 0.6], [rod, iron, 0, 1.4, 0, 0.05, 3.2, 0.05],
  [hoop, iron, 0, -0.25, 0, 2.6, 2.6, 2.6, Math.PI / 2], ...many(8, (i) => candle(Math.cos(i * 0.785) * 1.3, -0.2, Math.sin(i * 0.785) * 1.3, 0.34, 0.12))],
() => both((s) => [ // stained glass between them
  [box, stoneDark, s * 4.2, 0.42, 0, 0.5, 0.84, 9], [box, stone, s * 4.12, 0.88, 0, 0.72, 0.12, 9], ...[-1, 1].map((k): Spec => [box, stone, s * 4.5, 3.1, k * 1.75, 0.3, 4.4, 0.3]), [box, stone, s * 4.5, 6.1, 1.0, 0.3, 2.2, 0.3, -0.78], [box, stone, s * 4.5, 6.1, -1.0, 0.3, 2.2, 0.3, 0.78], [box, stoneDark, s * 4.6, 3.1, 3.2, 0.3, 4.4, 2.7], [box, stoneDark, s * 4.6, 3.1, -3.2, 0.3, 4.4, 2.7],
  ...many(20, (i): Spec[] => { const c = i % 4, r = Math.floor(i / 4), eggy = r > 0 && r < 4 && c > 0 && c < 3; return eggy ? [] : [[box, GLASS[(c * 2 + r * 3) % 5], s * 4.55, 1.45 + r * 0.92, -1.2 + c * 0.8, 0.05, 0.84, 0.72]]; }), [box, GLASS[1], s * 4.57, 3.3, 0, 0.04, 2.7, 1.5], ...egg(s * 4.5, 3.3, 0, 0.72, -s * Math.PI / 2),
  ...[-3.4, -2.6, 2.6, 3.4].flatMap((z, i) => candle(s * 4.1, 0.94, z, 0.25 + (i % 3) * 0.14))]),
() => [[box, wood, 13, 2, 0, 8, 16, 6], ...many(24, (i): Spec[] => [[box, mat(0x7d5a3a), 8.9, -4 + Math.floor(i / 4) * 2.4, -2.1 + (i % 4) * 1.4, 0.3, 2.1, 1.2], [box, brass, 8.7, -4 + Math.floor(i / 4) * 2.4, -2.1 + (i % 4) * 1.4, 0.1, 0.16, 0.4]]), ...many(16, (i, r): Spec[] => [[box, mat(0xfff6e0), 13 + (r() - 0.5) * 6, 10.2 + i * 0.16, (r() - 0.5) * 3, 2.4, 0.15, 1.8, 0, r() * 3]]), ...candle(10, 10, 2, 1.6, 0.5), ...egg(8.6, 9.2, 0, 1, -1.57)], // the biggest filing cabinet
[
  () => [[box, stoneDark, 14, 3, 0, 4.4, 26, 4.4], [spike, dull(0x3d4a66), 14, 21, 0, 6, 11, 6], ...many(9, (i): Spec[] => [[box, lit(0xffc070, 0.8), 11.76, -2 + Math.floor(i / 3) * 5, -1.3 + (i % 3) * 1.3, 0.06, 2.6, 0.5]])],
  () => [...many(22, (i, r): Spec[] => [[box, mat(i % 3 ? 0xfff6e0 : 0xd9c9a0), 9 + (r() - 0.5) * 0.7, -5 + i * 0.42, (r() - 0.5) * 0.7, 3, 0.4, 3.6, 0, (r() - 0.5) * 0.4]]), [drum, mat(0xb3123f), 9, 4.5, 0, 1.4, 0.2, 1.4]],
  () => [...candle(10, -8, 1, 13, 1.8), ...candle(12.5, -8, -2, 9.5, 1.5), ...candle(8.5, -8, -2.6, 8, 1.2)],
]);

// ---------------------------------------------------------------- 2. a hundred billion people, one lift
const NEON = [0xff3d8b, 0x35e0ff, 0xffd23f, 0x7dff6a].map((c) => lit(c)), WINDOW = [lit(0xffd890, 0.8), lit(0x9fdcff, 0.7), lit(0xff9d5c, 0.75), dull(0x20222e)];
const tower = (x: number, z: number, w: number, d: number, h: number, hex: number, seed: number): Spec[] => { const cols = Math.floor(d / 0.95), front = Math.floor(w / 0.95), rows = Math.floor(h / 1.5), y0 = -12; return [
  [box, dull(hex), x, y0 + h / 2, z, w, h, d], [box, dull(hex), x + 0.5, y0 + h + 0.6, z, w * 0.5, 1.2, d * 0.5], [rod, iron, x, y0 + h + 2.4, z, 0.1, 4, 0.1], [pip, lit(0xff3a2a), x, y0 + h + 4.5, z, 0.3, 0.3, 0.3],
  ...many(cols * rows, (i): Spec[] => { const k = (i * 7 + seed * 13 + ((i * i) % 11)) % 7; return k > 4 ? [] : [[card, WINDOW[k % 4], x - w / 2 - 0.03, y0 + 1 + Math.floor(i / cols) * 1.5, z - d / 2 + 0.6 + (i % cols) * 0.95, 0.5, 0.75, 1, 0, -Math.PI / 2]]; }),
  ...many(front * rows, (i): Spec[] => { const k = (i * 5 + seed * 11 + ((i * i) % 13)) % 7; return k > 4 ? [] : [[card, WINDOW[k % 4], x - w / 2 + 0.6 + (i % front) * 0.95, y0 + 1 + Math.floor(i / front) * 1.5, z + d / 2 + 0.03, 0.5, 0.75]]; })]; };
const pants = (x: number, y: number, hex: number): Spec[] => [[box, dull(hex), x, y, 0, 0.62, 0.2, 0.06], [box, dull(hex), x - 0.18, y - 0.22, 0, 0.25, 0.3, 0.06], [box, dull(hex), x + 0.18, y - 0.22, 0, 0.25, 0.3, 0.06], [pip, WHITE, x - 0.12, y, 0.03, 0.09, 0.09, 0.03], [pip, WHITE, x + 0.16, y - 0.05, 0.03, 0.09, 0.09, 0.03]];
const shirt = (x: number, y: number, hex: number): Spec[] => [[box, dull(hex), x, y - 0.18, 0, 0.46, 0.6, 0.06], [box, dull(hex), x - 0.32, y - 0.02, 0, 0.3, 0.2, 0.06, 0, 0, 0.5], [box, dull(hex), x + 0.32, y - 0.02, 0, 0.3, 0.2, 0.06, 0, 0, -0.5]];
const CITY = place({
  name: 'Rush Hour City', shout: 'RUSH HOUR CITY! POPULATION: YES!', sky: true, board: ['#10131f', '#35e0ff'], look: { sky: 0x101a2c, pillar: 0xffffff, wall: 0xffffff, floor: 0x67645f, lamp: 0xbfe4ff, air: 0x3c5c94, bounce: 0x4a2440 },
  signs: ['FLAT TO RENT. NO FLOOR', 'LIFT BROKEN SINCE YEAR 12', '1 BED, 40 FRIENDLY FLATMATES', 'EAT AT GARY\'S. PLEASE'],
}, () => both((s) => [
  [box, dull(0x6a7080), s * 4.2, 0.4, 0, 0.8, 0.8, 0.8], [rod, iron, s * 4.2, 3, 0, 0.24, 5.4, 0.24], [box, NEON[s < 0 ? 0 : 1], s * 4.0, 3.2, 0, 0.1, 2.6, 0.14], [box, dull(0xb9c2cf, { metal: 0.5 }), s * 4.25, 1.5, 0.1, 0.7, 0.6, 0.6], [drum, INK, s * 3.88, 1.5, 0.1, 0.44, 0.06, 0.44, 0, 0, Math.PI / 2], [box, iron, s * 4.2, 5.55, 0, 0.6, 0.16, 0.6]]),
() => [[rod, iron, 0, 0.1, 0, 0.09, 8.6, 0.09, 0, 0, Math.PI / 2], [rod, WHITE, 0, -0.05, 0.3, 0.035, 8.6, 0.035, 0, 0, Math.PI / 2], [box, iron, 0, 0, 0, 3.6, 0.2, 0.4], [box, lit(0xe4f4ff), 0, -0.13, 0, 3.4, 0.08, 0.3], ...pants(-3.0, -0.12, 0xff5a7a), ...shirt(-2.2, -0.08, 0x2f8f8a), ...shirt(2.3, -0.08, 0xffc21a), ...pants(3.1, -0.12, 0x4d84ff)],
() => both((s) => [
  [box, dull(0x7d8494), s * 4.15, 0.42, 0, 0.36, 0.84, 9], [box, dull(0xffc21a), s * 3.96, 0.7, 0, 0.03, 0.12, 9], [rod, iron, s * 4.15, 1.05, 0, 0.08, 9, 0.08, Math.PI / 2], ...many(3, (i): Spec[] => [[box, NEON[(i + (s < 0 ? 1 : 2)) % 4], s * 3.95, 0.36, -3 + i * 3, 0.03, 0.09, 1.4]]),
  [box, dull(0x9a4a30), s * 4.55, 1.25, 2.6, 0.8, 0.9, 1.0], [spike, dull(0x3f8a3a), s * 4.5, 1.9, -2.4, 0.8, 1, 0.8], [drum, dull(0xb5562c), s * 4.5, 1.2, -2.4, 0.5, 0.5, 0.5]]),
() => [...tower(15, 0, 7, 7, 34, 0x4a4660, 3), [drum, NEON[0], 10.8, 11, 0, 5.6, 0.3, 5.6, 0, 0, Math.PI / 2], ...egg(10.5, 11, 0, 2.1, -Math.PI / 2), [box, NEON[2], 10.9, 6.6, 0, 0.3, 0.6, 6], [box, NEON[1], 10.9, 5.4, 0, 0.3, 0.4, 5]], // the tallest breakfast advert in the world
[
  () => [...tower(9.4, 0, 3.8, 6.4, 19, 0x4d5468, 1), [box, NEON[0], 7.3, 4, 3.4, 0.2, 4.6, 0.8]],
  () => [...tower(12.6, 0.6, 5, 5.6, 27, 0x5a4b5e, 2), ...tower(7.9, -2, 2.2, 3, 10.5, 0x3f5a62, 5)],
  () => [...tower(10.6, -0.6, 4.4, 5, 14.5, 0x6a5648, 4), [box, NEON[2], 8.2, 1.2, 0, 0.2, 1.4, 3.6], [box, mat(0xffd23f), 6.6, -1.6, 1, 1.5, 0.7, 2.8], [box, mat(0x1c3036), 6.6, -1.1, 0.8, 1.2, 0.5, 1.4], [pip, lit(0xfff0c0), 6.1, -1.6, 2.45, 0.3, 0.3, 0.2], [pip, lit(0xfff0c0), 7.1, -1.6, 2.45, 0.3, 0.3, 0.2]],
]);

// ---------------------------------------------------------------- 3. they build war machines, but mostly they bake
const copper = mat(0xb8663a, { rough: 0.35, metal: 0.85, wear: 0.5 }), brick = dull(0x8a4a34), COAL = lit(0xff6a1a), crust = mat(0xa8652b), crumb = mat(0xf2d49a, { rough: 0.9, wear: 0 });
const loaf = (x: number, y: number, z: number, s = 1, ry = 0): Spec[] => [[bead, crust, x, y, z, 0.42 * s, 0.4 * s, 0.75 * s, 0, ry], ...[-1, 0, 1].map((k): Spec => [box, crumb, x + Math.sin(ry) * k * 0.18 * s, y + 0.19 * s, z + Math.cos(ry) * k * 0.18 * s, 0.24 * s, 0.03, 0.05 * s, 0, ry + 0.4])];
const toast = (x: number, y: number, z: number, s: number, ry = 0): Spec[] => [[box, crust, x, y, z, s, s, s * 0.16, 0, ry], [box, crumb, x + Math.sin(ry) * s * 0.03, y - s * 0.02, z + Math.cos(ry) * s * 0.03, s * 0.86, s * 0.84, s * 0.14, 0, ry], [bead, crust, x - Math.cos(ry) * s * 0.26, y + s * 0.46, z + Math.sin(ry) * s * 0.26, s * 0.52, s * 0.36, s * 0.16, 0, ry], [bead, crust, x + Math.cos(ry) * s * 0.26, y + s * 0.46, z - Math.sin(ry) * s * 0.26, s * 0.52, s * 0.36, s * 0.16, 0, ry]];
const BAKERY = place({
  name: 'The Holy Bakery', shout: 'THE HOLY BAKERY! PRAISE THE TOASTER!', sky: true, board: ['#f6e3bd', '#9a2f12'], look: { sky: 0x240c06, pillar: 0xffffff, wall: 0xffffff, floor: 0x747e58, lamp: 0xffa860, air: 0x7a4238, bounce: 0x5a2410 },
  signs: ['PRAISE THE CRUMB', 'THE TOASTER HAS SPOKEN: DING', 'BURNT IS A SACRED COLOUR', 'BREAD FOR THE BREAD THRONE'],
}, () => both((s) => [
  [box, brick, s * 4.25, 0.45, 0, 1, 0.9, 1.2], [drum, copper, s * 4.2, 3, 0, 0.62, 5, 0.62], ...[1.3, 2.9, 4.5].map((y): Spec => [drum, brass, s * 4.2, y, 0, 0.76, 0.16, 0.76]), [drum, WHITE, s * 3.84, 2.1, 0, 0.5, 0.08, 0.5, 0, 0, Math.PI / 2], [box, mat(0xd8322b), s * 3.79, 2.18, 0, 0.03, 0.2, 0.05, 0.6], [box, COAL, s * 3.74, 0.45, 0, 0.03, 0.36, 0.7], [drum, copper, s * 4.0, 5.4, 0, 0.5, 1, 0.5, 0, 0, s * 0.7]]),
() => [[box, copper, 0, 0.15, 0, 8.6, 0.3, 0.6], [box, iron, 0, -0.14, 0, 3.9, 0.16, 0.7], ...many(5, (i): Spec[] => [[rod, COAL, 0, -0.26, -0.24 + i * 0.12, 0.05, 3.6, 0.05, 0, 0, Math.PI / 2]]), ...both((s) => [[rod, iron, s * 2.9, -0.2, 0, 0.04, 0.5, 0.04], ...toast(s * 2.9, -0.72, 0, 0.62)])],
() => both((s) => [ // bread on its way to war
  [box, brick, s * 4.25, 0.36, 0, 0.5, 0.72, 9], [box, iron, s * 4.2, 0.78, 0, 0.78, 0.1, 9], [box, INK, s * 4.2, 0.85, 0, 0.6, 0.05, 9], ...[-3.6, -2.2, -0.8, 0.8, 2.2, 3.6].flatMap((z, i) => loaf(s * 4.2, 1.02, z, 1 + (i % 2) * 0.15, (i % 3) * 0.3 - 0.3)), [rod, copper, s * 4.45, 4.4, 0, 0.3, 9, 0.3, Math.PI / 2], [rod, brass, s * 4.4, 3.9, 0, 0.14, 9, 0.14, Math.PI / 2]]),
() => [[box, mat(0xd5dce6, { rough: 0.2, metal: 0.9, wear: 0.3 }), 15, 1, 0, 8, 12, 11], [box, INK, 15, 7.05, 0, 5, 0.2, 8.6], [box, COAL, 15, 7.1, 0, 4, 0.2, 7.6], ...toast(13.8, 9.6, 0, 6.4, -Math.PI / 2), ...toast(16.4, 8.8, 0, 6.4, -Math.PI / 2), [box, INK, 10.95, 1.6, 4, 0.2, 6, 0.6], [box, mat(0xd8322b), 10.5, 3.4, 4, 1, 0.9, 1.5], ...egg(10.8, 1.2, -1.2, 1.7, -Math.PI / 2)], // the Toaster
[
  () => [[box, brick, 10.4, -1.5, 0, 5, 12, 7], [box, INK, 7.86, -0.4, 0, 0.1, 3.2, 4], [box, COAL, 7.84, -0.9, 0, 0.12, 1.8, 3.4], [drum, brick, 11, 8.5, 0, 2.2, 9, 2.2], [drum, COAL, 11, 13.1, 0, 1.7, 0.2, 1.7]],
  () => [...many(3, (i): Spec[] => [[drum, dull(0x6b3f30), 9 + i * 2.6, 1 + i * 2, (i % 2) * 3 - 1.5, 1.8, 26, 1.8], [drum, COAL, 9 + i * 2.6, 14.1 + i * 2, (i % 2) * 3 - 1.5, 1.5, 0.2, 1.5], [drum, WHITE, 9 + i * 2.6, 9 + i * 2, (i % 2) * 3 - 1.5, 1.86, 0.8, 1.86]])],
  () => [[drum, copper, 10, -2, 0, 5.4, 9, 5.4], [ball, copper, 10, 2.5, 0, 5.4, 3, 5.4], [ball, mat(0xffe9a8, { rough: 0.4, soft: 0.4, wear: 0 }), 10, 3.2, 0, 4.6, 3.4, 4.6], [drum, brass, 10, 0.6, 0, 5.6, 0.4, 5.6]],
]);

// ---------------------------------------------------------------- 4. a war so old that nobody remembers whose
const mud = dull(0x6a5038, { rough: 0.6 }), sack = dull(0xb09a6c), plank = dull(0x77583a, { rough: 0.9, wear: 0.5 }), olive = mat(0x66703f, { rough: 0.6, metal: 0.3, wear: 1 });
const TRENCH = place({
  name: 'The Very Long Trench', shout: 'THE VERY LONG TRENCH! WHO ARE WE FIGHTING?', sky: true, board: ['#8a6b45', '#fff3d6'], look: { sky: 0x2a2620, pillar: 0xffffff, wall: 0xffffff, floor: 0x7a6247, lamp: 0xffd9a0, air: 0x6d6a5c, bounce: 0x4a3824 },
  signs: ['WAR IS THAT WAY. AND THAT WAY', 'DAY 36,500. STILL MUD', 'BRING YOUR OWN SPADE', 'MIND THE MINES. THEY\'RE MINE'],
}, () => both((s) => [[rod, plank, s * 4.0, 2.8, 0, 0.34, 5.6, 0.34], [rod, plank, s * 3.7, 4.8, 0, 0.2, 1.7, 0.2, 0, 0, s * -0.75], [box, plank, s * 4.0, 1.7, 0.2, 0.6, 0.16, 0.1, 0, 0, 0.1], [hoop, iron, s * 3.8, 3, 0, 0.44, 0.44, 0.44, 0, Math.PI / 2], [hoop, iron, s * 3.78, 2.95, 0.06, 0.4, 0.4, 0.4, 0.2, Math.PI / 2], [bead, olive, s * 4.0, 5.72, 0, 0.6, 0.42, 0.66], [drum, olive, s * 4.0, 5.62, 0, 0.76, 0.06, 0.82]]),
() => [[rod, plank, 0, 0.1, 0, 0.32, 8.6, 0.32, 0, 0, Math.PI / 2], [rod, INK, 0, -0.18, 0, 0.03, 0.4, 0.03], [box, lit(0xffb860, 0.45), 0, -0.36, 0, 0.24, 0.26, 0.24], [box, olive, 0, -0.2, 0, 0.32, 0.06, 0.32], ...both((s): Spec[] => [[box, dull(0x7c7a4a), s * 2.6, 0.02, 0, 2, 0.05, 2.4, 0.1, 0.1, s * 0.12], [box, dull(0x5c6038), s * 1.6, 0.06, 0.4, 1.3, 0.05, 1.8, 0.1, 0.5, s * 0.1]])],
() => both((s) => [ // sandbags
  ...many(24, (i, r): Spec[] => { const row = i % 3, k = Math.floor(i / 3); return [[bead, sack, s * (4.15 + (r() - 0.5) * 0.12), 0.2 + row * 0.3, -3.95 + k * 1.13 + (row % 2) * 0.5, 0.66, 0.4, 1.24, 0, (r() - 0.5) * 0.2]]; }),
  ...many(6, (i, r): Spec[] => [[box, plank, s * 4.75, 1.3, -3.75 + i * 1.5, 0.12, 2.6 + r() * 0.5, 1.4, 0, 0, s * -0.12]]), [ball, mud, s * 6.4, 0.2, 0, 4, 4.4, 11], [rod, iron, s * 5, 3.0, 0, 0.03, 9, 0.03, Math.PI / 2], [rod, iron, s * 5.2, 3.3, 0, 0.03, 9, 0.03, Math.PI / 2]]),
() => [[ball, mud, 13, -3, 0, 14, 7, 16], [box, olive, 12, 4.2, 0, 5.4, 2.4, 8, 0.35, 0, 0.5], [box, INK, 9.6, 3.6, 0.3, 1.2, 2.6, 8.6, 0.35, 0, 0.5], [drum, olive, 11.2, 6.2, -0.6, 3.6, 1.6, 3.6, 0.35, 0, 0.5], [rod, olive, 9.4, 8.6, 2.6, 0.6, 6.4, 0.6, 0.7, 0, 0.6], [bead, mat(0xffc933), 7.6, 11, 4.6, 1.5, 1.2, 1.5], [bead, mat(0xffc933), 7.3, 11.9, 5, 0.9, 0.9, 0.9], [spike, mat(0xff8a00), 7.1, 11.9, 5.6, 0.3, 0.5, 0.3, Math.PI / 2]], // a tank, and the duck that beat it
[
  () => [[ball, mud, 10, -2.5, 0, 9, 7, 12], [rod, plank, 9, 3.6, 0, 0.5, 7, 0.5, 0, 0, 0.12], [rod, plank, 8.1, 6.4, 0, 0.24, 2.6, 0.24, 0, 0, 0.9], [rod, plank, 9.6, 6, 0.4, 0.2, 2.2, 0.2, 0.5, 0, -0.8], [rod, plank, 8.6, 5, -0.5, 0.18, 1.8, 0.18, -0.8, 0, 0.5]],
  () => [[ball, mud, 12, -3.5, 1, 13, 8, 11], [rod, iron, 8.6, 2.2, 0, 1, 5, 1, 0.5, 0, 0.3], [drum, iron, 9.2, 0.4, -1.2, 2.2, 0.5, 2.2, 0, 0, Math.PI / 2], [drum, iron, 9.2, 0.4, 1.4, 2.2, 0.5, 2.2, 0, 0, Math.PI / 2]],
  () => [[ball, mud, 9.6, -3, -1, 8, 7, 9], [ball, mud, 14, -2, 3, 9, 9, 9], [rod, plank, 8.6, 2.4, 1, 0.16, 4, 0.16], [box, WHITE, 8.2, 3.8, 1, 0.06, 1, 1.5], ...pants(8.6, 4.8, 0xff5a7a)],
]);

// ---------------------------------------------------------------- 5. well. It was going to happen
const flesh = mat(0xd9607f, { rough: 0.22, metal: 0, soft: 0.7, wear: 0 }), fleshDark = mat(0xa03257, { rough: 0.25, metal: 0, soft: 0.6, wear: 0 }), bone = mat(0xf0dcc0, { rough: 0.4, metal: 0, soft: 0.35, wear: 0 }), goo = mat(0xb8f03a, { rough: 0.08, metal: 0, soft: 0.8, wear: 0, glow: 0.3 });
const GUT = place({
  name: 'Inside Gulp', shout: "OH NO. WE'RE INSIDE HER. THERE ARE TWO OF THEM?!", sky: false, board: ['#fff3d6', '#b0264f'], look: { sky: 0x2c0716, pillar: 0xffffff, wall: 0xffffff, floor: 0x3f5470, lamp: 0xffb0a0, air: 0x9a3a5e, bounce: 0x6a1c30 },
  signs: ['EXIT: DON\'T ASK', 'LUNCH IS SERVED. IT\'S YOU', 'PLEASE DO NOT TICKLE', 'YOU ARE HERE. SORRY'],
}, () => both((s) => [[ball, fleshDark, s * 4.4, 0.3, 0, 1.6, 1.2, 1.9], [rod, bone, s * 4.15, 2.0, 0, 0.44, 3.4, 0.5, 0, 0, s * -0.05], [bead, bone, s * 4.2, 3.7, 0, 0.62, 0.5, 0.66], [rod, bone, s * 4.0, 4.6, 0, 0.4, 1.9, 0.46, 0, 0, s * 0.22], [bead, bone, s * 3.75, 5.55, 0, 0.56, 0.5, 0.6]]),
() => [[arch, bone, 0, -0.35, 0, 0.92, 0.5, 1.2], [ball, flesh, 0, 3.5, 0, 1.2, 0.8, 1.2], [bead, flesh, 0, 2.9, 0, 0.4, 1.3, 0.4], [bead, flesh, 0, 2.2, 0, 0.6, 0.55, 0.6], [bead, goo, 1.9, 1.2, 0, 0.24, 0.9, 0.24], [bead, goo, -2.3, 0.9, 0.1, 0.2, 0.7, 0.2]],
() => both((s) => [
  ...many(9, (i, r): Spec[] => [[ball, i % 3 ? flesh : fleshDark, s * (4.5 + r() * 0.2), 0.25 + r() * 0.2, -4 + i, 1.3, 1.1 + r() * 0.3, 1.5]]), ...many(5, (i, r): Spec[] => [[ball, i % 2 ? fleshDark : flesh, s * (6.6 + r() * 0.6), 2.4 + r() * 1.6, -3.6 + i * 1.8, 3, 3.6, 2.6]]),
  [bead, goo, s * 4.1, 0.75, 1.6, 0.5, 0.3, 0.7], [bead, goo, s * 4.1, 0.8, -2.8, 0.36, 0.24, 0.4]]),
() => [[ball, fleshDark, 14, -3, 0, 16, 8, 16], [bead, mat(0xffc933), 11.5, 4.4, 0, 6.5, 5, 7.5], [bead, mat(0xffc933), 10.6, 8.4, 1.6, 4, 3.8, 4], [spike, mat(0xff8a00), 9.6, 8.1, 4, 1.4, 2, 1, Math.PI / 2 + 0.1, -0.3], [pip, INK, 9.1, 9.2, 3, 0.6, 0.7, 0.4], [pip, INK, 11, 9.3, 3.4, 0.6, 0.7, 0.4], [bead, mat(0xffc933), 11.5, 5.4, -3.6, 2, 2, 2.4, 0.6]], // she swallowed a duck, whole
[
  () => [[ball, flesh, 11, 1, 0, 9, 13, 10], [ball, fleshDark, 9, 7.5, 1, 6, 5, 9], [box, mat(C.vend), 7.0, 3.4, 1.4, 1.5, 2.7, 1.2, 0.3, 0.5, 0.4], [card, lit(0xfff0c8, 0.9), 6.75, 3.6, 2.1, 1, 1.3, 1, 0.1, 0.1, 0.4]],
  () => [[ball, fleshDark, 11.4, 0, 1, 9, 11, 9], [ball, flesh, 9.4, 7, -1, 7, 6, 8], [spike, mat(0xff8a00), 6.9, 3.6, 0, 1.2, 2, 1.2, 0.2, 0, 0.5], [box, mat(0xff8a00), 6.7, 2.7, 0.1, 1.5, 0.16, 1.5, 0.2, 0, 0.5]],
  () => [[ball, flesh, 11, -0.5, -1, 9, 12, 10], [ball, flesh, 9.6, 7.4, 1.5, 7, 5, 7], [box, olive, 7.2, 3.6, 0, 1.8, 0.9, 2.6, 0.2, 0.4, 0.7], [hoop, WHITE, 6.6, 4.6, 1.6, 1.5, 1.5, 1.5, 0.3, 0.8], [bead, goo, 6.3, 2.2, -1.6, 1, 0.8, 1.2]],
]);

export const PLACES: readonly Place[] = [STATION, CATHEDRAL, CITY, BAKERY, TRENCH, GUT];
/** How many holes he has fallen through by here. */
export function legAt(z: number) { const lip = holeFrom(z).lip, end = holeFrom(z).end; return Math.round((lip - 70) / 520) + (z > end ? 1 : 0); }
export const route = (seed: number, leg: number) => order(seed, leg, PLACES.length);

/** Every sign on one picture: one row for each place, four across. */
export function signs() {
  const c = document.createElement('canvas'), W = 512, H = 160; c.width = W * 4; c.height = H * PLACES.length; const p = c.getContext('2d')!, t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4;
  const write = () => { PLACES.forEach((q, r) => q.signs.forEach((text, k) => {
    const x = k * W, y = r * H; p.fillStyle = q.board[1]; p.fillRect(x, y, W, H); p.fillStyle = q.board[0]; p.fillRect(x + 8, y + 8, W - 16, H - 16); p.fillStyle = q.board[1]; p.textAlign = 'center'; p.textBaseline = 'middle';
    const words = text.split(' '); let best = [text], size = 0; for (let cut = 0; cut < words.length; cut++) { const lines = cut ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [text]; p.font = '100px "Bowlby One", "Arial Black", sans-serif'; const s = Math.min(cut ? 58 : 84, ...lines.map((l) => (100 * (W - 48)) / p.measureText(l).width)); if (s > size) { size = s; best = lines; } }
    p.font = `${Math.floor(size)}px "Bowlby One", "Arial Black", sans-serif`; best.forEach((l, i) => p.fillText(l, x + W / 2, y + H / 2 + (i - (best.length - 1) / 2) * size * 1.12 + size * 0.04)); })); t.needsUpdate = true; };
  write(); document.fonts.load('64px "Bowlby One"').then(write, () => {}); return t;
}
