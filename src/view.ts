// Draws the game. Reads the Sim, never changes it.
import * as T from 'three';
import { C, ball, bead, box, card, drum, ease, fuse, mat, mix, painted, part, partsOf, pip, slab, solid, unit } from './build';
import { LIGHTS, OPENING, ROAR, TURN, along, pacing, path, runUp, smooth, type Shot } from './opening';
import { makeSentry, makeHero, type Hero } from './hero';
import { CRYSTALS, caveFloor, caveWalls, closedSign } from './cave';
import { CLASSES, TURRET, TURRET_LANDS, Sim, DROP, FALL, FLY_Y, HOLE_LONG, holeFrom, type Hole, SHAPE, laneNow, laneX, lead, type Class, type Death, type Faction, type Kind, type Obstacle, type Power, type Treasure } from './sim';
import { type Look, PLACES, legAt, route, signs } from './places';
import { Air } from './air';
import { far } from './forge';
import { MARK, RIB, Surf, bevelled, gasGiant, marks, nebula, setLite, spot, world } from './surface';
import { Prints, floor } from './floors';
import { Dash } from './dash';
import { Blast } from './blast';
import { Star } from './hit';
import { makeBeast, makeRim, type Beast, type Rim, type Stage } from './chasers';
import { CURTAIN, HUNTERS, type Hunter } from './hunters';

/*
 * The ten obstacles. Each one is a joke about a corner of Warhammer 40,000 lore that
 * fans will recognise, with our own shape and name. Never use the real names, symbols
 * or model designs. +z faces the player.
 */
type Spec = [g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, sx?: number, sy?: number, sz?: number, rx?: number, ry?: number, rz?: number];
function kit(to: T.Group, specs: Spec[]) { for (const [g, m, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0] of specs) { const p = part(g, m, x, y, z, sx, sy, sz); p.rotation.set(rx, ry, rz); to.add(p); } return to; }
const INK = mat(0x1a1218), WHITE = mat(0xffffff), WAX = mat(0xb3123f);
const shard = new T.ConeGeometry(0.5, 1, 5), cone = new T.ConeGeometry(0.5, 1, 7);
const eyes = (x: number, y: number, z: number, s: number): Spec[] => [-1, 1].flatMap((k): Spec[] => [[pip, WHITE, k * x, y, z, s, s, s * 0.6], [pip, INK, k * x * 0.92, y, z + s * 0.26, s * 0.45, s * 0.5, s * 0.25]]);
const teeth = (n: number, w: number, y: number, z: number, h: number, up = false): Spec[] => Array.from({ length: n }, (_, i): Spec => [cone, mat(C.tooth), ((i + 0.5) / n - 0.5) * w, y, z, (w / n) * 0.9, h, 0.1, up ? 0 : Math.PI]);

/** Rivets in a line, because someone had to hold all this together. */
const rivets = (n: number, x0: number, y0: number, x1: number, y1: number, z: number, r = 0.05): Spec[] => Array.from({ length: n }, (_, i): Spec => { const k = n > 1 ? i / (n - 1) : 0; return [pip, mat(C.steel), mix(x0, x1, k), mix(y0, y1, k), z, r, r, r * 0.7]; });

/** An empire so big it loses planets in the filing. */
function makeForms() {
  const g = new T.Group(), paper = mat(C.paper), edge = mat(0xd9c9a0); let s = 3;
  for (const [x, n, w] of [[-0.56, 9, 0.6], [0.06, 7, 0.62], [0.62, 10, 0.54]]) for (let i = 0; i < n; i++) { s = (s * 7) % 13; kit(g, [[box, i % 2 ? paper : edge, x + (s - 6) * 0.008, 0.05 + i * 0.09, 0, w, 0.085, 0.72, 0, (s - 6) * 0.035]]); }
  kit(g, [[box, WAX, 0.06, 0.33, 0.01, 0.12, 0.66, 0.8], [box, WAX, 0.06, 0.67, 0, 0.12, 0.03, 0.78], [drum, WAX, 0.62, 0.94, 0.1, 0.24, 0.05, 0.24], [box, mat(C.brass), -0.56, 0.9, 0, 0.3, 0.14, 0.2], [box, paper, -0.95, 0.03, 0.5, 0.34, 0.02, 0.44, 0, 0.5], [box, paper, 0.4, 0.03, 0.62, 0.34, 0.02, 0.44, 0, -0.6]]);
  for (const x of [-0.56, 0.62]) for (let i = 0; i < 3; i++) kit(g, [[box, INK, x, 0.22 + i * 0.18, 0.37, 0.36, 0.025, 0.02]]);
  return fuse(g);
}
/** The plague god is a jolly grandfather. His little ones giggle. */
function makeSnot() {
  const g = new T.Group(), goo = mat(C.snot), deep = mat(0x6fa31c);
  kit(g, [[bead, goo, 0, 0.02, 0, 1.9, 0.14, 1.0], [bead, goo, -0.6, 0.02, 0.3, 0.9, 0.12, 0.7], [bead, goo, 0.65, 0.02, -0.2, 0.9, 0.12, 0.8], [bead, deep, 0.25, 0.07, 0.3, 0.3, 0.07, 0.25], [bead, deep, -0.8, 0.05, 0.1, 0.2, 0.07, 0.2]]);
  for (const [x, z, k] of [[-0.5, 0.05, 1], [0.12, -0.12, 1.25], [0.64, 0.1, 0.9]]) { const b = new T.Group(); kit(b, [[bead, goo, 0, 0.16, 0, 0.44, 0.4, 0.4], [bead, deep, 0.13, 0.3, 0.05, 0.1, 0.1, 0.1], [bead, INK, 0, 0.12, 0.17, 0.2, 0.1, 0.08], [box, WHITE, 0, 0.145, 0.205, 0.1, 0.03, 0.02], ...eyes(0.08, 0.25, 0.15, 0.1)]); b.position.set(x, 0, z); b.scale.setScalar(k); g.add(b); }
  return fuse(g);
}
/** Ancient robots, asleep in their tombs. They sleep with the lasers on. */
function makeGate() {
  const g = new T.Group(), metal = mat(C.robot), glow = mat(C.beam), bar = new T.MeshBasicMaterial({ color: C.beam, transparent: true, opacity: 0.88 });
  for (const s of [-1, 1]) kit(g, [[box, metal, s * 0.96, 1.2, 0, 0.26, 2.4, 0.42], [box, metal, s * 0.96, 0.12, 0, 0.4, 0.24, 0.6], [box, metal, s * 0.96, 2.55, 0, 0.42, 0.44, 0.46], [box, glow, s * 0.96, 0.7, 0.22, 0.06, 0.7, 0.02], [box, glow, s * 0.96 - 0.09, 2.56, 0.24, 0.11, 0.03, 0.02], [box, glow, s * 0.96 + 0.09, 2.56, 0.24, 0.11, 0.03, 0.02], [box, mat(0x2b2f3f), s * 0.96, 2.42, 0.24, 0.16, 0.05, 0.02], [cone, WHITE, s * 0.96, 2.9, 0, 0.3, 0.42, 0.3, 0, 0, s * -0.5], [bead, WHITE, s * 1.07, 3.1, 0, 0.12, 0.12, 0.12]]);
  fuse(g); const rays = new T.Group(); for (const y of [1.3, 1.62, 1.94]) rays.add(part(box, bar, 0, y, 0, 1.72, 0.1, 0.1)); rays.name = 'rays'; g.add(rays); return g;
}
/** Everyone knows red ones go faster. It works because they believe it. */
function makeBuggy() {
  const g = new T.Group(), red = mat(C.red), scrap = mat(0x8b8f99), green = mat(C.orc), fire = mat(C.hot);
  kit(g, [[box, red, 0, 0.5, -0.1, 1.2, 0.34, 1.5], [box, red, 0, 0.62, 0.55, 1.0, 0.3, 0.5, 0.25], [box, INK, 0, 0.42, 0.72, 0.96, 0.32, 0.1], ...teeth(6, 0.92, 0.51, 0.79, 0.16), ...teeth(6, 0.92, 0.33, 0.79, 0.16, true), [box, scrap, -0.5, 0.74, -0.2, 0.3, 0.06, 0.7, 0, 0.2, 0.2], [box, mat(0xffd23f), 0.4, 0.69, -0.1, 0.16, 0.04, 1.1], [bead, WHITE, -0.4, 0.8, 0.62, 0.2, 0.2, 0.16], [bead, WHITE, 0.4, 0.8, 0.62, 0.26, 0.26, 0.16], ...rivets(5, -0.5, 0.65, 0.5, 0.65, 0.76, 0.045), [box, INK, 0.0, 0.7, 0.36, 0.5, 0.03, 0.05], [box, INK, 0.0, 0.71, 0.24, 0.5, 0.03, 0.05]]);
  for (const s of [-1, 1]) kit(g, [[drum, INK, s * 0.72, 0.36, 0.42, 0.7, 0.32, 0.7, 0, 0, Math.PI / 2], [drum, INK, s * 0.72, 0.42, -0.6, 0.82, 0.36, 0.82, 0, 0, Math.PI / 2], [drum, scrap, s * 0.9, 0.36, 0.42, 0.3, 0.05, 0.3, 0, 0, Math.PI / 2], [drum, scrap, s * 0.92, 0.42, -0.6, 0.36, 0.05, 0.36, 0, 0, Math.PI / 2], ...Array.from({ length: 9 }, (_, i): Spec[] => { const a = i * 0.698; return [[box, mat(0x23263a), s * 0.72, 0.36 + Math.cos(a) * 0.35, 0.42 + Math.sin(a) * 0.35, 0.34, 0.06, 0.09, a], [box, mat(0x23263a), s * 0.72, 0.42 + Math.cos(a) * 0.41, -0.6 + Math.sin(a) * 0.41, 0.38, 0.06, 0.1, a]]; }).flat(), [drum, scrap, s * 0.4, 0.8, -0.8, 0.16, 0.5, 0.16, -0.7], [cone, fire, s * 0.4, 1.08, -1.1, 0.24, 0.5, 0.24, -0.9]]);
  kit(g, [[bead, green, 0, 0.92, -0.2, 0.46, 0.42, 0.42], [bead, green, 0, 0.82, 0.0, 0.36, 0.2, 0.26], [cone, WHITE, -0.1, 0.92, 0.12, 0.07, 0.14, 0.07], [cone, WHITE, 0.1, 0.92, 0.12, 0.07, 0.14, 0.07], [box, INK, 0, 1.0, -0.02, 0.44, 0.12, 0.1], [drum, mat(0xffd23f), -0.09, 1.0, 0.04, 0.13, 0.05, 0.13, Math.PI / 2], [drum, mat(0xffd23f), 0.09, 1.0, 0.04, 0.13, 0.05, 0.13, Math.PI / 2]]);
  return fuse(g);
}
/** Troops get posted to the battle from orbit. No brakes. */
function makePod() {
  const g = new T.Group(), fall = new T.Group(), hull = mat(C.pod), trim = mat(C.hot), dark = mat(0x3a3f55); fall.name = 'fall';
  kit(fall, [[drum, hull, 0, 1.25, 0, 1.5, 1.7, 1.3], [cone, trim, 0, 2.45, 0, 1.5, 0.7, 1.3], [drum, dark, 0, 0.3, 0, 1.2, 0.3, 1.05], [drum, trim, 0, 0.5, 0, 1.56, 0.1, 1.36], [box, dark, 0, 1.2, 0.64, 0.66, 1.1, 0.06], [box, trim, 0, 1.2, 0.68, 0.06, 1.0, 0.02], [box, mat(C.lamp), 0, 1.92, 0.62, 0.42, 0.14, 0.08], [box, hull, 0, 0.93, 0.7, 0.42, 0.2, 0.02], [box, WAX, 0, 0.93, 0.715, 0.3, 0.05, 0.01], ...rivets(4, -0.4, 0.7, -0.4, 1.7, 0.62), ...rivets(4, 0.4, 0.7, 0.4, 1.7, 0.62), [drum, dark, 0, 1.98, 0, 1.52, 0.03, 1.32], [drum, dark, 0, 0.72, 0, 1.52, 0.03, 1.32], [pip, mat(C.lamp), 0, 2.83, 0, 0.14, 0.14, 0.14]]);
  for (const s of [-1, 1]) kit(fall, [[box, trim, s * 0.8, 0.55, 0, 0.12, 1.0, 0.5, 0, 0, s * 0.25], [box, dark, s * 0.92, 0.08, 0, 0.4, 0.14, 0.5]]);
  fuse(fall); g.add(fall);
  const flame = part(cone, new T.MeshBasicMaterial({ color: C.hot, transparent: true, opacity: 0.9 }), 0, -0.6, 0, 0.9, 1.7, 0.9); flame.rotation.x = Math.PI; flame.name = 'flame'; fall.add(flame);
  const x = new T.Group(), paint = new T.MeshBasicMaterial({ color: C.hot, transparent: true, opacity: 0.95 }); x.name = 'mark';
  const hoop = new T.Mesh(new T.RingGeometry(0.72, 0.92, 32), paint); hoop.rotation.x = -Math.PI / 2; x.add(hoop); for (const k of [-1, 1]) { const b = part(box, paint, 0, 0, 0, 1.2, 0.01, 0.18); b.rotation.y = (k * Math.PI) / 4; x.add(b); } x.position.y = 0.03; g.add(x);
  return g;
}
/** A mouth on legs. Orc farmers use them as pets, food and weapons. */
function makeBiter() {
  const g = new T.Group(), skin = mat(C.biter), belly = mat(0xffa05c), body = new T.Group(); body.name = 'hop';
  kit(body, [[bead, skin, 0, 0.62, 0, 1.12, 0.94, 0.94], [bead, INK, 0, 0.5, 0.22, 0.94, 0.5, 0.62], [bead, belly, 0, 0.3, 0.12, 0.9, 0.36, 0.74], ...teeth(6, 0.78, 0.68, 0.47, 0.22), ...teeth(5, 0.7, 0.42, 0.48, 0.2, true), [bead, WAX, 0.05, 0.42, 0.42, 0.3, 0.1, 0.3], [box, INK, 0, 1.02, 0.3, 0.5, 0.07, 0.08, 0, 0, 0.12], [bead, WHITE, 0, 0.9, 0.34, 0.34, 0.3, 0.2], [bead, INK, 0, 0.88, 0.43, 0.13, 0.15, 0.08], [cone, belly, -0.36, 1.05, -0.05, 0.16, 0.34, 0.16, 0, 0, 0.5], [cone, belly, 0.36, 1.05, -0.05, 0.16, 0.34, 0.16, 0, 0, -0.5]]);
  for (const s of [-1, 1]) kit(body, [[bead, skin, s * 0.34, 0.12, 0.06, 0.3, 0.26, 0.46], [cone, WHITE, s * 0.34, 0.07, 0.3, 0.08, 0.14, 0.08, Math.PI / 2]]);
  fuse(body); g.add(body); return g;
}
/** The oldest heroes are kept in walking coffins and woken for emergencies. He was napping. */
function makeGrandad() {
  const g = new T.Group(), body = new T.Group(), hull = mat(C.old), dark = mat(0x56633f), brass = mat(C.brass), fluff = mat(0xf2f2f2); body.name = 'stomp';
  kit(body, [[box, hull, 0, 1.6, 0, 1.3, 1.3, 0.9], [box, dark, 0, 2.3, 0, 1.0, 0.2, 0.8], [box, brass, 0, 0.98, 0.02, 1.36, 0.1, 0.94], [box, INK, 0, 1.86, 0.44, 0.92, 0.42, 0.06], [bead, mat(C.face), 0, 1.84, 0.4, 0.62, 0.44, 0.24], [box, fluff, -0.13, 1.76, 0.54, 0.28, 0.1, 0.08, 0, 0, 0.3], [box, fluff, 0.13, 1.76, 0.54, 0.28, 0.1, 0.08, 0, 0, -0.3], [box, fluff, -0.13, 1.99, 0.52, 0.2, 0.07, 0.08, 0, 0, -0.25], [box, fluff, 0.13, 1.99, 0.52, 0.2, 0.07, 0.08, 0, 0, 0.25], ...eyes(0.12, 1.89, 0.5, 0.1), [box, C2(), 0, 1.35, 0.47, 0.8, 0.34, 0.03], [box, brass, 0, 1.35, 0.49, 0.5, 0.05, 0.02], [box, brass, 0, 1.44, 0.49, 0.3, 0.04, 0.02], ...rivets(6, -0.6, 2.17, 0.6, 2.17, 0.46), ...rivets(4, -0.59, 1.1, -0.59, 1.95, 0.46), ...rivets(4, 0.59, 1.1, 0.59, 1.95, 0.46), [box, mat(C.paper), 0.5, 1.12, 0.48, 0.13, 0.36, 0.02, 0, 0, 0.08], [drum, WAX, 0.49, 1.32, 0.49, 0.15, 0.04, 0.15, Math.PI / 2], [box, dark, 0, 1.66, 0.46, 0.98, 0.05, 0.08], [box, dark, 0, 2.09, 0.46, 0.98, 0.05, 0.08]]);
  for (const s of [-1, 1]) kit(body, [[box, hull, s * 0.84, 1.95, 0, 0.42, 0.5, 0.66], [box, dark, s * 0.36, 0.62, 0, 0.36, 0.7, 0.44], [box, hull, s * 0.38, 0.14, 0.08, 0.5, 0.28, 0.8], [drum, dark, s * 0.4, 2.5, -0.3, 0.16, 0.4, 0.16]]);
  kit(body, [[box, dark, -0.88, 1.45, 0.1, 0.24, 0.7, 0.3], [box, brass, -0.98, 1.0, 0.2, 0.1, 0.4, 0.3, 0, 0, -0.2], [box, brass, -0.76, 1.0, 0.2, 0.1, 0.4, 0.3, 0, 0, 0.2], [box, dark, 0.88, 1.5, 0.3, 0.22, 0.24, 0.8], [box, mat(0x7a4a22), 0.88, 0.75, 0.72, 0.1, 1.5, 0.1], [box, mat(0x7a4a22), 0.88, 1.52, 0.62, 0.1, 0.1, 0.34]]);
  fuse(body); g.add(body); return g;
}
const C2 = () => mat(0x6b2130);
/** Someone looked at a chainsaw and thought: sword. */
function makeChain() {
  const g = new T.Group(), arm = new T.Group(), steel = mat(C.steel), dark = mat(0x3a3f55), hazard = mat(0xffc21a); arm.name = 'swing';
  for (let i = 0; i < 6; i++) kit(arm, [[box, dark, 0, -0.15 - i * 0.2, 0, i % 2 ? 0.05 : 0.14, 0.2, i % 2 ? 0.14 : 0.05]]);
  kit(arm, [[box, mat(0x5b2a1a), 0, -1.5, 0, 0.18, 0.5, 0.18], [box, hazard, 0, -1.8, 0, 1.0, 0.16, 0.3], [box, C2(), 0, -2.05, 0, 0.62, 0.4, 0.34], [box, steel, 0, -3.0, 0, 0.56, 1.7, 0.14], [box, dark, 0, -2.95, 0, 0.22, 1.5, 0.17], [cone, steel, 0, -4.0, 0, 0.56, 0.34, 0.14, Math.PI]]);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) kit(arm, [[cone, mat(C.tooth), s * 0.34, -2.3 - i * 0.18, 0, 0.16, 0.2, 0.1, 0, 0, s * -1.9]]);
  fuse(arm); arm.position.y = 5.42; g.add(arm);
  const floor = new T.Group(); for (let i = 0; i < 6; i++) kit(floor, [[box, i % 2 ? INK : hazard, (i - 2.5) * 0.34, 0.015, 0, 0.34, 0.03, 0.34]]); g.add(fuse(floor)); return g;
}
/** Hive monsters tunnel up under your feet. This one is Gulp's, and it is four. */
function makeJunior() {
  const g = new T.Group(), up = new T.Group(), skin = mat(C.worm), gum = mat(C.gum), rock = mat(C.floor), rubble = new T.Group(); up.name = 'burst'; rubble.name = 'rubble';
  kit(up, [[bead, skin, 0, 0.3, -0.1, 1.3, 1.0, 1.1], [bead, gum, 0, 0.8, -0.05, 1.16, 0.7, 1.0], [bead, skin, 0, 1.25, 0, 1.24, 0.9, 1.04], [bead, skin, 0, 1.8, 0.02, 1.36, 1.1, 1.1], [bead, mat(C.throat), 0, 1.72, 0.36, 0.96, 0.76, 0.5], ...teeth(6, 0.8, 1.98, 0.6, 0.24), ...teeth(5, 0.7, 1.46, 0.6, 0.22, true), ...eyes(0.3, 2.36, 0.25, 0.42), [box, mat(0x6ff2e4), 0, 2.42, -0.15, 0.6, 0.14, 0.14], [bead, mat(0xffe02e), 0, 2.5, -0.1, 0.18, 0.18, 0.18]]);
  for (const s of [-1, 1]) kit(up, [[cone, mat(C.tooth), s * 0.78, 1.35, 0.25, 0.2, 0.7, 0.2, 0.9, 0, s * -0.7]]);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; kit(rubble, [[box, i % 2 ? rock : mat(C.floor2), Math.cos(a) * 0.78, 0.1, Math.sin(a) * 0.6, 0.42, 0.34, 0.3, a, a * 2, 0.5]]); }
  kit(rubble, [[drum, INK, 0, 0.012, 0, 1.4, 0.02, 1.1]]);
  g.add(fuse(up), fuse(rubble)); return g;
}
/** Every machine has a spirit, and it wants candles, oil and exact change. */
function makeVending() {
  const g = new T.Group(), tip = new T.Group(); tip.name = 'tip';
  const add = (...a: Parameters<typeof part>) => { const p = part(...a); p.position.z -= 0.6; tip.add(p); };
  add(box, mat(C.vend), 0, 1.35, 0, 1.75, 2.7, 1.2);
  add(box, mat(0x1c3036), -0.22, 1.6, 0.59, 1.1, 1.7, 0.06);
  const cans = [0xffd23f, 0x3fd0c9, 0xffffff, 0xff8a00];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const can = mat(cans[(r + c * 2) % 4], { rough: 0.12, metal: 0.4, glow: 0.3, wear: 0 }), x = -0.58 + c * 0.36, y = 1.05 + r * 0.52; add(drum, can, x, y, 0.64, 0.2, 0.32, 0.16); add(drum, mat(C.steel), x, y + 0.17, 0.64, 0.18, 0.03, 0.14); add(drum, mat(C.steel), x, y - 0.17, 0.64, 0.18, 0.03, 0.14); if (!c) add(box, mat(C.steel), -0.22, y - 0.21, 0.65, 1.08, 0.04, 0.16); }
  for (const x of [-0.8, 0.36]) add(box, mat(C.steel), x, 1.6, 0.63, 0.05, 1.76, 0.08); for (const y of [0.74, 2.46]) add(box, mat(C.steel), -0.22, y, 0.63, 1.2, 0.05, 0.08);
  for (let i = 0; i < 9; i++) add(box, INK, 0.52 + (i % 3) * 0.08, 1.79 - Math.floor(i / 3) * 0.09, 0.63, 0.05, 0.055, 0.03); add(box, INK, 0.6, 1.5, 0.63, 0.12, 0.02, 0.03); add(box, mat(0x5dff7a), 0.6, 1.3, 0.62, 0.2, 0.08, 0.03);
  for (const x of [-0.8, 0.8]) for (const y of [0.12, 2.6]) add(pip, mat(C.steel), x, y, 0.6, 0.07, 0.07, 0.05); add(box, mat(0x7a1712), 0, 0.06, 0, 1.8, 0.12, 1.24);
  add(box, mat(0xffffff), 0.6, 1.65, 0.6, 0.28, 0.5, 0.05); add(box, mat(0x1c3036), 0, 0.4, 0.6, 1.2, 0.3, 0.05);
  // The shrine part: candles, prayer slips in red wax, and a halo made from a gear.
  for (const [x, h] of [[-0.7, 0.34], [-0.45, 0.22], [0.5, 0.28], [0.74, 0.4]]) { add(drum, mat(C.paper), x, 2.7 + h / 2, 0.3, 0.16, h, 0.16); add(cone, mat(C.hot), x, 2.8 + h, 0.3, 0.1, 0.2, 0.1); }
  for (const [x, y, k] of [[0.62, 1.05, 0.1], [-0.7, 0.72, -0.12]]) { add(box, mat(C.paper), x, y - 0.2, 0.63, 0.2, 0.46, 0.02); tip.children.at(-1)!.rotation.z = k; add(drum, WAX, x, y, 0.65, 0.2, 0.04, 0.2); tip.children.at(-1)!.rotation.x = Math.PI / 2; }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; add(box, mat(C.brass), Math.cos(a) * 0.5, 3.1 + Math.sin(a) * 0.5, 0, i % 2 ? 0.28 : 0.2, 0.2, 0.1); tip.children.at(-1)!.rotation.z = a; }
  fuse(tip); tip.position.z = 0.6; g.add(tip); return g;
}
/** Orcs love a fight more than winning it. This one brought a plank. */
function makeBoy() {
  const g = new T.Group(), b = new T.Group(), skin = mat(C.orc), vest = mat(0x7a4a22), scrap = mat(0x8b8f99); b.name = 'hop';
  kit(b, [[bead, vest, 0, 0.52, 0, 0.86, 0.66, 0.6], [box, scrap, 0.16, 0.62, 0.26, 0.4, 0.34, 0.1, -0.2, 0.2, 0.2], [box, INK, 0, 0.3, 0.02, 0.78, 0.12, 0.56], [box, mat(C.red), 0, 0.3, 0.3, 0.2, 0.16, 0.05],
    [bead, skin, 0, 0.98, 0.12, 0.62, 0.5, 0.54], [bead, skin, 0, 0.8, 0.26, 0.64, 0.32, 0.4], [box, INK, 0, 0.84, 0.45, 0.36, 0.06, 0.06], [cone, WHITE, -0.16, 0.93, 0.46, 0.1, 0.22, 0.08], [cone, WHITE, 0.16, 0.93, 0.46, 0.1, 0.22, 0.08], [bead, mat(0x86c95a), 0, 0.98, 0.42, 0.16, 0.13, 0.14], ...eyes(0.12, 1.06, 0.34, 0.13), [box, INK, 0, 1.15, 0.36, 0.42, 0.06, 0.08],
    [cone, skin, -0.38, 1.02, 0.08, 0.16, 0.34, 0.1, 0, 0, 1.4], [cone, skin, 0.38, 1.02, 0.08, 0.16, 0.34, 0.1, 0, 0, -1.4], [box, mat(0xffd23f), 0, 1.25, 0.06, 0.12, 0.16, 0.4], ...rivets(2, 0.02, 0.72, 0.32, 0.72, 0.32, 0.05), ...rivets(2, 0.02, 0.52, 0.32, 0.52, 0.32, 0.05), [box, mat(0x3f7a28), -0.14, 0.97, 0.375, 0.03, 0.16, 0.02, 0, 0, 0.5], ...[0, 1, 2].map((i): Spec => [pip, skin, -0.72 + i * 0.08, 0.27, 0.24, 0.1, 0.16, 0.12]), ...[0, 1, 2].map((i): Spec => [pip, mat(0x86c95a), 0.66, 1.12 + i * 0.07, 0.25, 0.2, 0.08, 0.1])]);
  for (const s of [-1, 1]) kit(b, [[bead, skin, s * 0.5, 0.66, 0.05, 0.36, 0.36, 0.36], [bead, INK, s * 0.22, 0.09, 0.08, 0.3, 0.2, 0.44]]);
  kit(b, [[bead, skin, -0.62, 0.46, 0.16, 0.26, 0.4, 0.28], [bead, skin, 0.6, 0.96, 0.12, 0.26, 0.5, 0.28], [box, mat(0xa8652b), 0.66, 1.36, 0.14, 0.2, 0.86, 0.14, 0, 0, -0.18], [cone, scrap, 0.62, 1.58, 0.24, 0.07, 0.2, 0.07, 1.57], [cone, scrap, 0.76, 1.44, 0.24, 0.07, 0.2, 0.07, 1.57]]);
  fuse(b); g.add(b); return g;
}
/** If it is big and it swings, an orc will call it engineering. */
function makeWrecker() {
  const g = new T.Group(), arm = new T.Group(), iron = mat(0x4b4f5c), rust = mat(0x9a4a26); arm.name = 'swing';
  for (let i = 0; i < 9; i++) kit(arm, [[box, iron, 0, -0.15 - i * 0.32, 0, i % 2 ? 0.07 : 0.2, 0.34, i % 2 ? 0.2 : 0.07]]);
  kit(arm, [[bead, iron, 0, -3.56, 0, 1.36, 1.3, 1.1], [box, rust, 0, -3.56, 0, 1.4, 0.16, 1.14], [box, mat(0xffd23f), 0, -3.24, 0.5, 0.5, 0.1, 0.06, -0.3], ...eyes(0.22, -3.46, 0.5, 0.24), ...teeth(5, 0.72, -3.74, 0.54, 0.2), [box, INK, 0, -3.66, 0.5, 0.78, 0.08, 0.08]]);
  for (const a of [0.6, 1.57, 2.54, -0.6, -1.57, -2.54]) if (Math.abs(a) !== 1.57) kit(arm, [[cone, mat(C.steel), Math.sin(a) * 0.76, -3.56 + Math.cos(a) * 0.72, 0, 0.26, 0.36, 0.26, 0, 0, -a]]); else kit(arm, [[cone, mat(C.steel), Math.sign(a) * 0.82, -3.56, 0, 0.26, 0.36, 0.26, 0, 0, -a]]);
  fuse(arm); arm.position.y = 5.42; g.add(arm); return g;
}
/** Orcs also have walking war machines. Theirs is mostly buckets. */
function makeBucket() {
  const g = new T.Group(), b = new T.Group(), rust = mat(0xb5562c), scrap = mat(0x8b8f99), dark = mat(0x3d3a3a); b.name = 'stomp';
  kit(b, [[drum, rust, 0, 1.35, 0, 1.3, 1.35, 1.1], [drum, dark, 0, 0.72, 0, 1.4, 0.14, 1.18], [drum, scrap, 0, 2.25, 0, 0.92, 0.6, 0.84], [drum, scrap, 0, 1.97, 0, 1.06, 0.08, 0.96], [box, INK, 0, 2.28, 0.38, 0.6, 0.16, 0.12], [bead, mat(0xffe02e), -0.14, 2.28, 0.45, 0.13, 0.11, 0.05], [bead, mat(0xffe02e), 0.16, 2.28, 0.45, 0.1, 0.09, 0.05], [box, INK, 0, 1.3, 0.53, 0.86, 0.5, 0.06], ...teeth(5, 0.8, 1.46, 0.58, 0.24), ...teeth(5, 0.8, 1.16, 0.58, 0.24, true), [box, scrap, -0.3, 1.75, 0.5, 0.42, 0.24, 0.06, 0, 0, 0.2], ...rivets(2, -0.46, 1.7, -0.14, 1.8, 0.54, 0.05), ...rivets(5, -0.4, 0.86, 0.4, 0.86, 0.47), [box, mat(0xffd23f), 0.3, 1.78, 0.46, 0.26, 0.1, 0.05, 0, 0.5, -0.1], [drum, dark, 0.4, 2.3, -0.42, 0.18, 1.1, 0.18], [cone, mat(C.hot), 0.4, 2.98, -0.42, 0.2, 0.36, 0.2], [new T.TorusGeometry(0.44, 0.03, 5, 14, Math.PI), dark, 0, 2.5, 0]]);
  for (const s of [-1, 1]) kit(b, [[box, dark, s * 0.36, 0.44, 0, 0.26, 0.56, 0.3], [box, scrap, s * 0.38, 0.12, 0.1, 0.5, 0.24, 0.8], [drum, dark, s * 0.8, 1.65, 0, 0.34, 0.34, 0.34, 0, 0, Math.PI / 2]]);
  kit(b, [[box, rust, -0.92, 1.3, 0.22, 0.2, 0.6, 0.24, -0.5], [box, scrap, -1.0, 0.98, 0.44, 0.08, 0.36, 0.2, -0.3, 0, -0.35], [box, scrap, -0.82, 0.98, 0.44, 0.08, 0.36, 0.2, -0.3, 0, 0.35], [box, rust, 0.92, 1.4, 0.3, 0.2, 0.2, 0.7], [drum, scrap, 0.92, 1.4, 0.8, 0.7, 0.05, 0.7, 0, 0, Math.PI / 2], ...Array.from({ length: 8 }, (_, i): Spec => [cone, WHITE, 0.92, 1.4 + Math.cos(i * 0.785) * 0.38, 0.8 + Math.sin(i * 0.785) * 0.38, 0.06, 0.14, 0.12, i * 0.785])]);
  fuse(b); g.add(b); return g;
}
/** A glowing line on the floor: whatever is coming, it is coming down this. */
function floorLine(color: number, long: number) {
  const l = part(box, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false }), 0, 0.03, long / 2, 0.3, 0.02, long); l.name = 'line'; return l;
}
const IVORY = mat(0xf6ecd8), TEAL = mat(0x1fa39a), ROSE = mat(0xe86aa0), GEM = mat(0x54e6ff), GOLD = mat(0xffc933);
/** Ten thousand years old, faster than you, and would like you to know both. */
function makeElf() {
  const g = new T.Group(), b = new T.Group(), hair = mat(0xffe9a8), pale = mat(0xf9d9bd); b.name = 'leap';
  kit(b, [[bead, TEAL, 0, 1.22, 0, 0.52, 0.66, 0.36], [bead, IVORY, 0, 1.32, 0.09, 0.44, 0.36, 0.28], [bead, GEM, 0, 1.3, 0.24, 0.12, 0.16, 0.06], [cone, TEAL, 0, 0.82, 0, 0.56, 0.5, 0.42], [drum, GOLD, 0, 0.98, 0, 0.36, 0.05, 0.3], [box, ROSE, 0, 0.72, 0.18, 0.16, 0.56, 0.03, -0.15],
    [bead, pale, 0, 1.82, 0.04, 0.36, 0.46, 0.36], [cone, IVORY, 0, 2.28, -0.02, 0.42, 0.62, 0.42, -0.16], [drum, GOLD, 0, 2.0, 0.02, 0.4, 0.05, 0.4, -0.1], [bead, GEM, 0, 2.08, 0.2, 0.1, 0.13, 0.05], [cone, pale, -0.3, 1.88, 0, 0.12, 0.42, 0.07, 0, 0, 1.15], [cone, pale, 0.3, 1.88, 0, 0.12, 0.42, 0.07, 0, 0, -1.15],
    [bead, hair, 0, 2.06, -0.3, 0.2, 0.24, 0.3], [cone, hair, 0, 1.62, -0.42, 0.22, 0.9, 0.18, Math.PI - 0.2], ...eyes(0.085, 1.85, 0.19, 0.1), [box, TEAL, -0.085, 1.9, 0.225, 0.12, 0.04, 0.04, 0, 0, 0.18], [box, TEAL, 0.085, 1.9, 0.225, 0.12, 0.04, 0.04, 0, 0, -0.18], [cone, pale, 0, 1.8, 0.24, 0.06, 0.12, 0.08, 1.9], [box, WAX, 0.03, 1.7, 0.2, 0.11, 0.025, 0.03, 0, 0, 0.25]]);
  for (const s of [-1, 1]) kit(b, [[bead, IVORY, s * 0.33, 1.44, 0, 0.26, 0.22, 0.28], [drum, TEAL, s * 0.13, 0.4, s * 0.12, 0.15, 0.76, 0.15, s * -0.35], [cone, IVORY, s * 0.13, 0.06, s * 0.24 + 0.08, 0.16, 0.36, 0.12, 1.57]]);
  kit(b, [[drum, IVORY, -0.44, 1.16, 0, 0.11, 0.5, 0.11, 0, 0, -0.4], [drum, IVORY, 0.46, 1.68, 0.04, 0.11, 0.54, 0.11, 0, 0, -0.45], [drum, GEM, 0.6, 1.98, 0.1, 0.52, 0.04, 0.52, 1.2], [drum, IVORY, 0.6, 1.98, 0.11, 0.24, 0.05, 0.24, 1.2]]);
  fuse(b); b.scale.set(1.3, 1.12, 1.3); g.add(b, floorLine(0x54e6ff, 12)); return g;
}
/** They don't build things, they sing them out of bone. You can hear it was a slow song. */
function makeFence() {
  const g = new T.Group();
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.4, h = [0.62, 0.8, 0.92, 0.8, 0.62][i]; kit(g, [[cone, IVORY, x, h / 2, 0, 0.4, h, 0.4, 0, 0, x * -0.25], [bead, i % 2 ? ROSE : GEM, x, 0.36, 0.13, 0.13, 0.22, 0.1]]); }
  kit(g, [[box, IVORY, 0, 0.09, 0, 2.0, 0.16, 0.44], [box, GOLD, 0, 0.18, 0.02, 2.02, 0.04, 0.42], [box, TEAL, 0, 0.09, 0.23, 1.8, 0.06, 0.02]]); return fuse(g);
}
/** Their guns throw spinning blades. This one is from the big gun. */
function makeDisc() {
  const g = new T.Group(), b = new T.Group(); b.name = 'spin'; b.position.y = 1.62;
  kit(b, [[drum, GEM, 0, 0, 0, 1.3, 0.07, 1.3], [drum, IVORY, 0, 0, 0, 0.8, 0.14, 0.8], [bead, ROSE, 0, 0.05, 0, 0.34, 0.24, 0.34]]); for (let i = 0; i < 6; i++) { const a = i * 1.047; kit(b, [[box, WHITE, Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68, 0.42, 0.05, 0.24, 0, -a + 0.6]]); }
  fuse(b); g.add(b, floorLine(0xff2a1a, 16)); return g;
}
/** Their secret road between the stars. Very rude to stand in the doorway. Stands on the floor and is full to the bottom, so nobody tries to slide under it. */
function makePortal() {
  const g = new T.Group(), frame = new T.Group();
  kit(frame, [[box, IVORY, 0, 0.09, 0.1, 2.1, 0.18, 1.0], [box, GOLD, 0, 0.2, 0.08, 2.0, 0.05, 0.86], [box, IVORY, 0, 2.72, 0, 2.1, 0.36, 0.6], [box, GOLD, 0, 2.52, 0.02, 2.0, 0.06, 0.6], [bead, GEM, 0, 2.74, 0.3, 0.3, 0.3, 0.16], [cone, IVORY, 0, 3.25, 0, 0.36, 0.72, 0.3]]);
  for (const s of [-1, 1]) kit(frame, [[box, IVORY, s * 0.82, 1.35, 0, 0.42, 2.5, 0.56], [box, IVORY, s * 0.82, 0.36, 0.04, 0.52, 0.34, 0.68], [box, GOLD, s * 0.82, 0.56, 0.04, 0.5, 0.06, 0.64], [bead, ROSE, s * 0.82, 1.45, 0.28, 0.18, 0.34, 0.1], [bead, ROSE, s * 0.82, 2.0, 0.28, 0.13, 0.2, 0.1], [bead, ROSE, s * 0.82, 0.95, 0.28, 0.13, 0.2, 0.1], [cone, IVORY, s * 0.92, 3.1, 0, 0.24, 0.6, 0.22, 0, 0, s * -0.25]]);
  g.add(fuse(frame)); const pool = new T.Group(); pool.name = 'swirl'; pool.position.set(0, 1.36, 0.05);
  for (let i = 0; i < 4; i++) pool.add(part(box, new T.MeshBasicMaterial({ color: [0x2b1a78, 0x5a2fc0, 0x8f5cf0, 0xd9c4ff][i] }), 0, 0, i * 0.03, 1, 1, 0.02)); g.add(pool); return g;
}
/** Gulp's grandchildren. There are always more of them than there were. */
function makeSwarm() {
  const g = new T.Group(), packs = [new T.Group(), new T.Group()], shell = mat(0xb04fe0), belly = mat(0xffb8d8), claw = mat(C.tooth);
  for (const [i, [x, z, k]] of ([[-0.62, 0.1, 1], [0, 0.32, 1.15], [0.62, 0.05, 0.95], [-0.3, -0.42, 0.9], [0.34, -0.4, 1]] as const).entries()) {
    const b = new T.Group(); b.name = 'bug' + i;
    kit(b, [[pip, belly, 0, 0.24, 0, 0.36, 0.3, 0.46], [pip, shell, 0, 0.33, -0.05, 0.4, 0.26, 0.5], [pip, shell, 0, 0.42, 0.22, 0.3, 0.26, 0.28], [box, INK, 0, 0.33, 0.35, 0.2, 0.08, 0.05], ...teeth(3, 0.18, 0.35, 0.37, 0.09), ...eyes(0.08, 0.48, 0.32, 0.12), [cone, claw, -0.2, 0.36, 0.3, 0.08, 0.36, 0.08, 1.9, 0, 0.3], [cone, claw, 0.2, 0.36, 0.3, 0.08, 0.36, 0.08, 1.9, 0, -0.3], [box, shell, 0, 0.09, 0.08, 0.44, 0.05, 0.05], [box, shell, 0, 0.09, -0.12, 0.44, 0.05, 0.05]]);
    b.position.set(x, 0, z); b.scale.setScalar(k * 1.4); packs[i % 2].add(b);
  }
  g.add(...packs.map(fuse)); return g;
}
/** Nobody has asked who is sitting on them. */
function makeEggs() {
  const g = new T.Group(), egg = mat(0xe9b7d0), spot = mat(0x9b3f8f), slime = mat(0x7d2c66);
  kit(g, [[bead, slime, 0, 0.02, 0, 2.0, 0.2, 1.0]]);
  for (const [x, z, s, r] of [[-0.62, 0, 0.9, 0.2], [0, 0.08, 1.12, -0.06], [0.62, -0.02, 0.94, -0.22], [-0.3, -0.3, 0.7, 0], [0.34, -0.3, 0.72, 0]]) kit(g, [[bead, egg, x, 0.4 * s, z, 0.56 * s, 0.82 * s, 0.56 * s, 0, 0, r], [bead, spot, x - 0.12, 0.52 * s, z + 0.22 * s, 0.14, 0.16, 0.08], [bead, spot, x + 0.13, 0.3 * s, z + 0.24 * s, 0.1, 0.12, 0.06]]);
  kit(g, [[box, INK, 0, 0.56, 0.36, 0.36, 0.17, 0.06], ...eyes(0.08, 0.56, 0.37, 0.13)]); return fuse(g);
}
/** The rest of this one is on the roof. */
function makeTail() {
  const g = new T.Group(), b = new T.Group(), shell = mat(0x6d2f8f), flesh = mat(0xf0a3c4); b.name = 'swing';
  for (let i = 0; i < 8; i++) { const w = 0.95 - i * 0.075, y = -0.1 - i * 0.43; kit(b, [[bead, i % 2 ? shell : flesh, Math.sin(i * 0.8) * 0.16, y, 0, w, 0.6, w * 0.85], [cone, mat(C.tooth), Math.sin(i * 0.8) * 0.16, y, 0.4 * w + 0.06, 0.14, 0.3, 0.14, 1.9]]); }
  kit(b, [[bead, shell, -0.1, -3.45, 0, 0.8, 0.6, 0.6], [cone, mat(C.tooth), 0, -3.92, 0.04, 0.32, 0.72, 0.2, Math.PI], [cone, mat(C.tooth), -0.52, -3.66, 0.04, 0.24, 0.78, 0.18, 0, 0, 2.3], [cone, mat(C.tooth), 0.4, -3.66, 0.04, 0.24, 0.78, 0.18, 0, 0, -2.3]]);
  fuse(b); b.position.y = 5.5; g.add(b); return g;
}
/** The five power-ups. Same rule as the obstacles: the joke is theirs, the shape is ours. */
const POWER_MAKERS: Record<Power, () => T.Group> = {
  // Orcs brew it from fungus, and whatever an orc believes comes true.
  beer: () => { const g = new T.Group(), wood = mat(0xa8652b), foam = mat(0xfff6e0); return fuse(kit(g, [[drum, wood, 0, 0, 0, 0.6, 0.62, 0.6], [drum, mat(C.steel), 0, 0.2, 0, 0.64, 0.07, 0.64], [drum, mat(C.steel), 0, -0.2, 0, 0.64, 0.07, 0.64], [box, wood, 0.42, 0.02, 0, 0.1, 0.4, 0.12], [box, wood, 0.34, 0.18, 0, 0.2, 0.1, 0.12], [box, wood, 0.34, -0.15, 0, 0.2, 0.1, 0.12], [bead, foam, 0, 0.34, 0, 0.64, 0.26, 0.64], [bead, foam, -0.22, 0.22, 0.2, 0.22, 0.34, 0.2], [bead, mat(0xd8322b), 0.04, 0.6, 0, 0.42, 0.26, 0.42], [drum, foam, 0.04, 0.48, 0, 0.12, 0.2, 0.12], [bead, WHITE, -0.06, 0.68, 0.12, 0.1, 0.06, 0.1], [bead, WHITE, 0.16, 0.66, 0.08, 0.08, 0.06, 0.08]])); },
  // Assault troops get jump packs. He gets kitchenware.
  toaster: () => { const g = new T.Group(), chrome = mat(0xd5dce6); return fuse(kit(g, [[slab(0.84, 0.52, 0.46, 0.12), chrome, 0, 0, 0], [box, INK, 0, 0.26, 0.09, 0.6, 0.02, 0.09], [box, INK, 0, 0.26, -0.09, 0.6, 0.02, 0.09], [slab(0.44, 0.4, 0.07, 0.03), mat(0xd99a4a), 0, 0.42, 0.09], [slab(0.44, 0.4, 0.07, 0.03), mat(0xd99a4a), 0, 0.34, -0.09], [box, mat(C.hot), 0, -0.22, 0, 0.86, 0.07, 0.48], [box, WAX, 0.45, 0.06, 0, 0.08, 0.1, 0.16], [cone, mat(C.hot), -0.24, -0.46, 0, 0.24, 0.44, 0.24, Math.PI], [cone, mat(C.hot), 0.24, -0.46, 0, 0.24, 0.44, 0.24, Math.PI], [cone, WHITE, -0.56, 0.1, 0, 0.3, 0.5, 0.06, 0, 0, 1.2], [cone, WHITE, 0.56, 0.1, 0, 0.3, 0.5, 0.06, 0, 0, -1.2]])); },
  // Heroes wear a halo with a force field in it. This one still has the price tag.
  halo: () => { const g = new T.Group(), gold = mat(0xffc933); return fuse(kit(g, [[new T.TorusGeometry(0.4, 0.09, 8, 24), gold, 0, 0.12, 0, 1, 1, 1, 1.2], [drum, mat(C.steel), 0, -0.2, -0.36, 0.04, 0.6, 0.04], [box, mat(C.paper), 0.36, -0.2, 0.2, 0.24, 0.32, 0.02, 0, 0, 0.2], [box, WAX, 0.36, -0.18, 0.215, 0.14, 0.04, 0.02, 0, 0, 0.2], [box, INK, 0.33, -0.01, 0.2, 0.02, 0.14, 0.02]])); },
  // The machine priests are more metal than man, so handle with care.
  magnet: () => { const g = new T.Group(), red = mat(0xe5261f), tip = mat(0xe9edf2); return fuse(kit(g, [[new T.TorusGeometry(0.32, 0.13, 8, 18, Math.PI), red, 0, 0.06, 0], [box, red, -0.32, -0.08, 0, 0.26, 0.3, 0.26], [box, red, 0.32, -0.08, 0, 0.26, 0.3, 0.26], [box, tip, -0.32, -0.32, 0, 0.26, 0.2, 0.26], [box, tip, 0.32, -0.32, 0, 0.26, 0.2, 0.26]])); },
  // Stasis: time runs slower near it. He mostly uses it for naps.
  watch: () => { const g = new T.Group(), gold = mat(C.brass); return fuse(kit(g, [[drum, gold, 0, -0.05, 0, 0.84, 0.16, 0.84, Math.PI / 2], [drum, WHITE, 0, -0.05, 0.05, 0.7, 0.1, 0.7, Math.PI / 2], [box, INK, 0, 0.06, 0.11, 0.05, 0.24, 0.02], [box, INK, 0.08, -0.05, 0.11, 0.18, 0.05, 0.02], [drum, gold, 0, 0.42, 0, 0.14, 0.12, 0.14], [new T.TorusGeometry(0.1, 0.03, 6, 12), gold, 0, 0.54, 0]])); },
};
/** Loot, cheapest first. */
const LOOT_MAKERS: Record<Treasure, () => T.Group> = {
  // Orcs use teeth as money. They grow back, so the economy is fine.
  tooth: () => { const g = new T.Group(), bone = mat(C.tooth); return fuse(kit(g, [[slab(0.46, 0.32, 0.36, 0.1), bone, 0, 0.1, 0], [cone, bone, -0.12, -0.18, 0, 0.2, 0.4, 0.22, Math.PI], [cone, bone, 0.12, -0.18, 0, 0.2, 0.4, 0.22, Math.PI], [bead, bone, -0.12, 0.25, 0, 0.2, 0.14, 0.26], [bead, bone, 0.12, 0.25, 0, 0.2, 0.14, 0.26], [box, mat(0xffc933), 0.14, 0.12, 0.17, 0.14, 0.16, 0.05]])); },
  // The official ration. It is considered rude to ask what, or who, is in it.
  ration: () => { const g = new T.Group(), foil = mat(0x9aa7b5); return fuse(kit(g, [[box, mat(0xb39a6b), 0, 0.16, 0, 0.36, 0.26, 0.2], [slab(0.42, 0.42, 0.26, 0.04), foil, 0, -0.12, 0], [cone, foil, -0.15, 0.1, 0.08, 0.14, 0.14, 0.1], [cone, foil, 0.02, 0.1, 0.1, 0.14, 0.14, 0.1], [cone, foil, 0.16, 0.1, 0.08, 0.14, 0.14, 0.1], [box, WAX, 0, -0.13, 0.135, 0.3, 0.24, 0.02], ...eyes(0.07, -0.1, 0.14, 0.07), [box, WHITE, 0, -0.19, 0.15, 0.14, 0.025, 0.02]])); },
  coffee: () => { const g = new T.Group(), tin = mat(0x5f8f5a), steam = mat(0xffffff); return fuse(kit(g, [[drum, tin, 0, -0.06, 0, 0.42, 0.44, 0.42], [drum, mat(0x3b1f10), 0, 0.165, 0, 0.36, 0.02, 0.36], [new T.TorusGeometry(0.13, 0.035, 6, 12), tin, 0.25, -0.05, 0], [box, mat(C.paper), 0, -0.06, 0.21, 0.2, 0.16, 0.02], [bead, steam, -0.06, 0.3, 0, 0.12, 0.14, 0.12], [bead, steam, 0.04, 0.44, 0, 0.1, 0.13, 0.1], [bead, steam, -0.03, 0.57, 0, 0.07, 0.1, 0.07]])); },
  // Holy stickers for good soldiers.
  seal: () => { const g = new T.Group(), paper = mat(C.paper); return fuse(kit(g, [[box, paper, -0.12, -0.3, -0.02, 0.18, 0.56, 0.02, 0, 0, -0.16], [box, paper, 0.12, -0.32, -0.02, 0.18, 0.6, 0.02, 0, 0, 0.14], [box, INK, -0.12, -0.32, 0, 0.1, 0.02, 0.01, 0, 0, -0.16], [box, INK, 0.13, -0.36, 0, 0.1, 0.02, 0.01, 0, 0, 0.14], [drum, WAX, 0, 0.1, 0, 0.54, 0.12, 0.54, Math.PI / 2], ...Array.from({ length: 9 }, (_, i): Spec => [bead, WAX, Math.cos(i * 0.7) * 0.26, 0.1 + Math.sin(i * 0.7) * 0.26, 0, 0.16, 0.16, 0.12]), [box, mat(0xffc933), 0.05, 0.11, 0.08, 0.07, 0.26, 0.04, 0, 0, -0.65], [box, mat(0xffc933), -0.1, 0.06, 0.08, 0.07, 0.14, 0.04, 0, 0, 0.65]])); }, // a gold tick
  // Whole wars are fought over ancient plans. This one is for a chair.
  blueprint: () => { const g = new T.Group(), blue = mat(0x2f7bff), line = mat(0xe8f4ff), gold = mat(0xffc933); return fuse(kit(g, [[box, blue, 0, 0.05, 0, 0.72, 0.62, 0.03], [drum, blue, 0, 0.38, 0, 0.14, 0.76, 0.14, 0, 0, Math.PI / 2], [drum, blue, 0, -0.28, 0, 0.14, 0.76, 0.14, 0, 0, Math.PI / 2], ...[-1, 1].flatMap((s): Spec[] => [[bead, gold, s * 0.42, 0.38, 0, 0.18, 0.18, 0.18], [bead, gold, s * 0.42, -0.28, 0, 0.18, 0.18, 0.18], [box, line, -0.12, 0.14, s * 0.02, 0.035, 0.3, 0.01], [box, line, 0.02, 0.0, s * 0.02, 0.28, 0.035, 0.01], [box, line, -0.1, -0.09, s * 0.02, 0.035, 0.16, 0.01], [box, line, 0.14, -0.09, s * 0.02, 0.035, 0.16, 0.01]])])); },
};
const LOOT_MAX = 48;
const LOOT_SIZE: Record<Treasure, number> = { tooth: 1.05, ration: 1.1, coffee: 1.2, seal: 1.35, blueprint: 1.5 };
const POWER_GLOW: Record<Power, number> = { beer: 0x9bd32f, toaster: 0xff8a00, halo: 0xffd84a, magnet: 0xff5a7a, watch: 0x6ff2e4 };

/** How far ahead things are drawn. A scan lays out the course further than that. */
const SEEN = 132, FIRES = 10;
const TRAIL = 110, TRAIL_STEP = 0.7;
function ribbon() {
  const g = new T.BufferGeometry(), n = (TRAIL + 1) * 2, uv = new Float32Array(n * 2), index: number[] = [];
  for (let i = 0; i <= TRAIL; i++) { uv[i * 4 + 2] = 1; if (i < TRAIL) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(index);
  const c = document.createElement('canvas'); c.width = 64; c.height = 1; const x = c.getContext('2d')!, f = x.createLinearGradient(0, 0, 64, 0); for (const [at, l] of [[0, 0], [0.12, 1], [0.24, 0.7], [0.76, 0.7], [0.88, 1], [1, 0]]) f.addColorStop(at, `rgb(${l * 255} ${l * 255} ${l * 255})`); x.fillStyle = f; x.fillRect(0, 0, 64, 1);
  return new T.Mesh(g, new T.MeshBasicMaterial({ alphaMap: new T.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false }));
}
class Pool {
  free: T.Object3D[] = []; used = new Map<number, T.Object3D>();
  constructor(private make: () => T.Object3D, private scene: T.Scene, warm: number) { for (let i = 0; i < warm; i++) this.free.push(this.build()); }
  private first?: T.Object3D;
  /** Copies share the first one's shapes, so a new one costs next to nothing. */
  private build() { const o = this.first ? this.first.clone(true) : (this.first = this.make()); o.visible = false; this.scene.add(o); return o; }
  get(id: number) {
    let o = this.used.get(id);
    if (!o) { o = this.free.pop() ?? this.build(); o.visible = true; o.rotation.set(0, 0, 0); this.used.set(id, o); }
    return o;
  }
  private darks = new Map<T.Object3D, T.Object3D[]>();
  shadows(g: T.Object3D, on: boolean) { let l = this.darks.get(g); if (!l) { l = []; g.traverse((o) => { if (o.name === 'shade') l!.push(o); }); this.darks.set(g, l); } for (const o of l) o.visible = on; }
  keep(live: Set<number>) { for (const [id, o] of this.used) if (!live.has(id)) { o.visible = false; this.used.delete(id); this.free.push(o); } }
}

// What falls out when something breaks.
const BITS: Record<Kind, number[]> = { forms: [C.paper, 0xd9c9a0, C.paper, 0xb3123f], vending: [C.vend, 0xffd23f, 0x3fd0c9, 0xffffff, C.vend, 0xff8a00], snot: [C.snot, 0x6fa31c], gate: [C.robot, C.beam], buggy: [C.red, 0x23263a, C.red, 0x8b8f99], pod: [C.pod, C.hot, 0x3a3f55], biter: [C.biter, 0xffa05c, C.tooth], grandad: [C.old, 0x56633f, C.brass, 0xf2f2f2], chain: [C.steel, 0xffc21a, C.tooth], junior: [C.worm, C.gum, C.floor],
  boy: [C.orc, 0x7a4a22, 0x8b8f99], wrecker: [0x4b4f5c, 0x9a4a26, C.steel], bucket: [0xb5562c, 0x8b8f99, 0x3d3a3a], elf: [0x1fa39a, 0xf6ecd8, 0xffe9a8, 0x54e6ff], fence: [0xf6ecd8, 0x54e6ff, 0xe86aa0], disc: [0x54e6ff, 0xf6ecd8], portal: [0xf6ecd8, 0x7a3fe0, 0xffc933], swarm: [0x6d2f8f, 0xf0a3c4, 0x9bd32f], eggs: [0xe9b7d0, 0x7d2c66, 0x9bd32f], tail: [0x6d2f8f, C.tooth, 0xf0a3c4] };
/** What the station looks like under each lot. Floor is a tint on top of the tiles. */
type Mood = Faction | 'station' | 'cave';
const MOOD: Record<Mood, Look> = {
  station: { sky: 0x0e0c1c, pillar: 0xb5492c, wall: 0xb8ae98, floor: 0x5d6770, lamp: 0xffe2b8, air: 0x4a5a86, bounce: 0x3a2c30 },
  orcs: { sky: 0x1c0b05, pillar: 0x6b3216, wall: 0x93702a, floor: 0x6a5a48, lamp: 0xff9d4a, air: 0x6a4030, bounce: 0x3a2410 },
  elves: { sky: 0x061c26, pillar: 0xe9dfca, wall: 0x1f8f88, floor: 0x5f7d80, lamp: 0xc4fff2, air: 0x3f7f8c, bounce: 0x24383a },
  cave: { sky: 0, pillar: 0, wall: 0, floor: 0, lamp: 0, air: 0, bounce: 0 }, // just below
  bugs: { sky: 0x17061d, pillar: 0x7a2c5e, wall: 0x452058, floor: 0x5a4664, lamp: 0xff9ae0, air: 0x64408a, bounce: 0x3c1836 },
};
const CAVE = { sky: 0x140d0c, lamp: 0xffcf98, air: 0x4a3a52, bounce: 0x3a2618 };
MOOD.cave = { ...MOOD.station, ...CAVE };
/** An invasion somewhere that has its own colours: the light changes, the things keep most of theirs. */
const blend = (raid: Look, home: Look): Look => { const a = new T.Color(), b = new T.Color(), m = (k: keyof Look, f: number) => a.set(home[k]).lerp(b.set(raid[k]), f).getHex(); return { sky: m('sky', 0.6), lamp: m('lamp', 0.65), air: m('air', 0.6), bounce: m('bounce', 0.5), floor: m('floor', 0.4), pillar: m('pillar', 0.25), wall: m('wall', 0.25) }; };
const BURSTS = 3, CHUNKS = 18;
/** What each place's floor is made of: a scan, and how often it repeats in a metre. */
const BED = ([[6, 0.9], [10, 0.45], [13, 0.5], [15, 0.9], [12, 0.4], [14, 1.2]] as const).map(([scan, times]) => new T.Vector2(scan, times));
const RING = 48, RIBS = 14, NEAR = 5;

/** One nine-metre stretch of the station: girders, wall panels and a roof lamp. Drawn over and over. */
function makeGirders() {
  const g = new T.Group(), paint = mat(0xffffff, { rough: 0.5, metal: 0.35, wear: 1 }), iron = mat(0x6a6e78, { rough: 0.5, metal: 0.9, wear: 0.6 });
  for (const s of [-1, 1]) {
    kit(g, [[box, paint, s * 3.86, 2.8, 0, 0.1, 5.6, 0.7], [box, paint, s * 4.34, 2.8, 0, 0.1, 5.6, 0.7], [box, paint, s * 4.1, 2.8, 0, 0.46, 5.6, 0.16], [box, iron, s * 4.05, 0.12, 0, 0.8, 0.24, 1.0], [box, iron, s * 3.8, 3.4, 0, 0.06, 0.7, 0.8], [box, mat(0xffc21a), s * 3.8, 1.2, 0, 0.03, 0.3, 0.72], [box, INK, s * 3.79, 1.2, 0, 0.03, 0.3, 0.2]]);
    for (const z of [-0.36, 0.36]) for (const y of [0.32, 3.16, 3.64]) kit(g, [[pip, iron, s * 3.77, y, z * 0.8, 0.09, 0.09, 0.09]]);
    kit(g, [[drum, iron, s * 3.74, 4.2, 0.22, 0.07, 2.6, 0.07], [box, paint, s * 3.55, 5.1, 0, 0.1, 1.0, 0.3, 0, 0, s * 0.8]]);
  }
  return partsOf(g);
}
/** The same stretch from far away. */
function makeFarGirders() { const g = new T.Group(), paint = mat(0xffffff, { rough: 0.5, metal: 0.35, wear: 1 }); for (const s of [-1, 1]) kit(g, [[box, paint, s * 4.1, 2.8, 0, 0.58, 5.6, 0.6]]); return partsOf(g); }
function makeFarWalls() { const g = new T.Group(), paint = mat(0xffffff, { rough: 0.55, metal: 0.15, wear: 1 }), iron = mat(0x5a5e68, { rough: 0.5, metal: 0.9, wear: 0.5 }); for (const s of [-1, 1]) kit(g, [[box, paint, s * 4.1, 0.42, 0, 0.32, 0.84, 9], [box, iron, s * 4.08, 0.92, 0, 0.46, 0.09, 9], [box, paint, s * 4.12, 5.1, 0, 0.3, 0.62, 9], [box, iron, s * 3.86, 4.78, 0, 0.26, 0.2, 9], [box, mat(0xfff0d0, { glow: 1, wear: 0 }), s * 3.935, 0.62, 0, 0.02, 0.05, 5]]); return partsOf(g); }
function makeWalls() {
  const g = new T.Group(), paint = mat(0xffffff, { rough: 0.55, metal: 0.15, wear: 1 }), dull = mat(0x9a9a9a, { rough: 0.7, metal: 0.2, wear: 0.6 }), iron = mat(0x5a5e68, { rough: 0.5, metal: 0.9, wear: 0.5 }), lit = mat(0xfff0d0, { glow: 1, rough: 0.3, wear: 0 });
  for (const s of [-1, 1]) {
    kit(g, [[box, dull, s * 4.14, 0.42, 0, 0.28, 0.84, 9], [box, iron, s * 4.08, 0.92, 0, 0.46, 0.09, 9], [box, paint, s * 4.12, 5.1, 0, 0.3, 0.62, 9], [box, iron, s * 3.92, 4.72, 0, 0.3, 0.06, 9], [drum, iron, s * 3.88, 4.84, 0, 0.13, 9, 0.13, Math.PI / 2], [drum, mat(0x8a3a22, { rough: 0.6, metal: 0.5, wear: 0.6 }), s * 3.72, 4.82, 0, 0.09, 9, 0.09, Math.PI / 2], [drum, iron, s * 4.2, 1.12, 0, 0.12, 9, 0.12, Math.PI / 2]]);
    for (let i = 0; i < 4; i++) { const z = -3.38 + i * 2.25; kit(g, [[box, paint, s * 3.98, 0.44, z, 0.08, 0.56, 1.9], [box, iron, s * 4.2, 1.04, z, 0.1, 0.16, 0.12], [box, iron, s * 3.88, 4.84, z, 0.2, 0.2, 0.1]]); if (i % 2) for (let k = 0; k < 4; k++) kit(g, [[box, INK, s * 3.935, 0.3 + k * 0.1, z + 0.4, 0.02, 0.045, 0.7]]); else kit(g, [[box, lit, s * 3.935, 0.62, z, 0.02, 0.05, 1.3]]); }
  }
  return partsOf(g);
}
function makeRoof() {
  const g = new T.Group(), paint = mat(0xffffff, { rough: 0.5, metal: 0.35, wear: 1 }), iron = mat(0x6a6e78, { rough: 0.5, metal: 0.9, wear: 0.6 });
  kit(g, [[box, paint, 0, 0.2, 0, 8.8, 0.1, 0.7], [box, paint, 0, -0.2, 0, 8.8, 0.1, 0.7], [box, paint, 0, 0, 0, 8.8, 0.36, 0.14], [box, iron, 0, -0.32, 0, 3.7, 0.16, 0.56], [box, mat(0xfff4e0, { glow: 1, rough: 0.3, wear: 0 }), 0, -0.41, 0, 3.4, 0.06, 0.34]]);
  for (const s of [-1, 1]) for (const x of [0.9, 2.5, 3.6]) kit(g, [[box, iron, s * x, 0, 0.12, 0.08, 0.34, 0.5]]);
  return partsOf(g);
}

/** What the miners left behind: props, lanterns, crystals, and the torn edge of the deck far above. */
function makeCaveProps() {
  const g = new T.Group(), wood = mat(0x7a5232, { rough: 0.85, metal: 0, wear: 0.3 }), iron = mat(0x5a5e68, { rough: 0.5, metal: 0.9, wear: 0.6 }), lit = mat(0xffd08a, { glow: 1, rough: 0.3, wear: 0 }), gem = mat(0x9a4dff, { glow: 0.45, rough: 0.12, metal: 0.1, wear: 0 }), deck = mat(0x5d6770, { rough: 0.45, metal: 0.8, wear: 1 });
  for (let s = 4.5 + RIB * 3; s < HOLE_LONG; s += RIB) {
    kit(g, [[box, wood, 0, 5.55, -s, 9.6, 0.3, 0.32], [drum, iron, 0, 5.3, -s, 0.03, 0.4, 0.03], [drum, iron, 0, 5.1, -s, 0.34, 0.07, 0.34], [drum, lit, 0, 4.93, -s, 0.24, 0.28, 0.24], [drum, iron, 0, 4.77, -s, 0.3, 0.05, 0.3]]);
    for (const k of [-1, 1]) kit(g, [[box, wood, k * 4.25, 2.7, -s, 0.32, 5.4, 0.3], [box, wood, k * 3.85, 4.95, -s, 0.16, 1.2, 0.2, 0, 0, k * 0.8]]);
  }
  CRYSTALS.forEach(([s, x, y, k], n) => { for (let i = 0; i < 5; i++) { const a = i * 1.9 + n, lean = 0.25 + (i % 3) * 0.28; kit(g, [[shard, gem, x + Math.cos(a) * 0.34 * k, y + (i % 2) * 0.12 * k, -s + Math.sin(a) * 0.34 * k, 0.3 * k * (1 - i * 0.09), (1.5 - i * 0.2) * k, 0.3 * k * (1 - i * 0.09), Math.sin(a) * lean, 0, -Math.cos(a) * lean - Math.sign(x) * -0.35]]); } });
  for (const [x, w, a, b] of [[-3.1, 1.7, 0.7, 0.1], [-1.3, 1.5, 1.15, -0.15], [0.5, 1.6, 0.5, 0.08], [2.1, 1.3, 1.3, 0.2], [3.4, 1.2, 0.85, -0.1]]) kit(g, [[box, deck, x, DROP - 0.1 - Math.sin(a) * 0.65, -Math.cos(a) * 0.65, w, 0.08, 1.5, -a, 0, b]]);
  kit(g, [[box, deck, 0, DROP - 0.32, 0.15, 8.6, 0.5, 0.3]]);
  return partsOf(g);
}

function ringStrip() {
  const g = new T.BufferGeometry(), ix: number[] = [];
  for (let i = 0; i < RING; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  g.setAttribute('position', new T.BufferAttribute(new Float32Array((RING + 1) * 6), 3)); g.setAttribute('aOut', new T.BufferAttribute(new Float32Array(Array.from({ length: (RING + 1) * 2 }, (_, i) => i % 2)), 1)); g.setIndex(ix); return g;
}
// The inside of her lips: wet, lumpy, and dark towards the edge of the screen.
const GUM_VERT = 'attribute float aOut; varying vec2 vP; varying float vK; void main() { vP = position.xy; vK = aOut; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const GUM_FRAG = `uniform vec3 uC; uniform float uLump; uniform sampler2D uDetail; varying vec2 vP; varying float vK; void main() {
  float a = atan(vP.y, vP.x), d = vK * 5.0; vec4 t = texture2D(uDetail, vec2(a * 0.9549, d * 0.8 - 0.1)), f = texture2D(uDetail, vec2(a * 2.8648, d * 2.6)); float lump = (t.x + f.x * 0.6 - 0.8) * uLump;
  vec3 c = uC * uC * mix(1.0, 0.10, smoothstep(0.0, 0.9, d)) * (0.55 + 0.75 * t.b); c += c * lump * 2.2; float lip = exp(-pow((d - 0.07) * 16.0, 2.0)); c += vec3(1.0, 0.75, 0.8) * (lip * 0.32 * (0.4 + t.b) + pow(clamp(lump + 0.42, 0.0, 1.0), 9.0) * 0.9);
  gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(0.4545)), 1.0); }`;

export class View {
  readonly gl: T.WebGLRenderer; readonly scene = new T.Scene(); readonly cam = new T.PerspectiveCamera(60, 1, 0.1, 400);
  private heroes: Partial<Record<Class, Hero>> = {}; private hero!: Hero; private pulse: T.Mesh; private pulseAt = -9; private pulseFar = 0; private boostAt = -9; private face = Math.PI; private blob: T.Mesh; private spot = spot();
  /** Who is after him. Built when first needed, or while the title screen has nothing better to do. */
  private hunter: Hunter = 'gulp'; private beasts: Partial<Record<Hunter, Beast>> = {}; private rims: Partial<Record<Hunter, Rim & { mesh: T.InstancedMesh }>> = {}; private staged = false; private stand1: T.Mesh | null = null; private hats: Partial<Record<Class, T.Object3D>> = {};
  private pools: Record<Kind, Pool>; private gifts: Record<Power, Pool>; private badges: Record<Power, T.Object3D>; private wet = part(box, new T.MeshBasicMaterial({ color: 0x7af0ff }), 0, 0, 0); private skin = new Surf(0xffffff, undefined, { blending: T.CustomBlending, blendSrc: T.ConstantAlphaFactor, blendDst: T.OneMinusConstantAlphaFactor, blendAlpha: 1 }); private bubble: T.Mesh; private jets = new T.Group(); private lift = 0; private big = 1; private loot: Record<Treasure, T.InstancedMesh>;
  private deck: T.Mesh; private deck2: T.Mesh; private cave = new T.Group(); private gravel = caveFloor(); private hole: Hole | null = null; private dist = 0; private fell = 0; private heroShade: T.Object3D[] = [];
  private glows: T.InstancedMesh; private pillars: T.InstancedMesh; private walls: T.InstancedMesh; private farPillars: T.InstancedMesh; private farWalls: T.InstancedMesh; private floorMarks = marks(true, 24); private airMarks = marks(false, 64); private roof: T.InstancedMesh;
  private jaws = new T.Group(); private air = new Air(); private gum: T.Mesh; private stars: T.Points; private planet: T.Object3D;
  private cans: T.InstancedMesh; private canV: T.Vector3[] = [];
  private chunks: T.InstancedMesh; private chunkV: { v: T.Vector3; s: T.Vector3 }[] = []; private bursts = Array.from({ length: BURSTS }, () => ({ at: -9, x: 0, z: 0 })); private nextBurst = 0; private tint = new T.Color();
  private stage = 0; private hitAt = -9; private hitX = 0; private hitY = 0; private airT = 0;
  private bite = 0; private shake = 0; private phase = 0; private bank = 0; private portrait = false;
  private m = new T.Matrix4(); private q = new T.Quaternion(); private v = new T.Vector3(); private s = new T.Vector3(); private e = new T.Euler(); private look = new T.Vector3();
  private dark = new T.Color(C.throat); private live = new Set<number>(); private ratio = 1; private slowFrames = 0; private frames = 0;
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    const s = this.scene; s.background = new T.Color(C.space); s.fog = new T.Fog(C.space, 45, 125);
    s.add(this.cam);

    this.gl.outputColorSpace = T.SRGBColorSpace; const inst = (g: T.BufferGeometry, m: T.Material, n: number) => { const i = new T.InstancedMesh(g, m, n); i.frustumCulled = false; s.add(i); return i; };
    this.pillars = inst(makeGirders(), new Surf(0xffffff, {}, { plain: true }), NEAR); this.walls = inst(makeWalls(), new Surf(0xffffff, {}, { plain: true }), NEAR); this.farPillars = inst(makeFarGirders(), this.pillars.material as Surf, RIBS - NEAR); this.farWalls = inst(makeFarWalls(), this.walls.material as Surf, RIBS - NEAR); this.roof = inst(makeRoof(), new Surf(0xffffff, {}, { plain: true }), RIBS);
    const floor = new T.PlaneGeometry(8, 200); floor.rotateX(-Math.PI / 2); this.deck = new T.Mesh(solid(floor, {}), new Surf(0xffffff, {}, { deck: true })); this.deck.position.z = -80; this.deck.frustumCulled = false; this.deck2 = this.deck.clone(); s.add(this.deck, this.deck2);
    { const sign = closedSign(), props = new T.Mesh(makeCaveProps(), painted), rock = caveWalls(); sign.position.set(0, DROP - 1.2, -(FALL - 2.8)); this.cave.add(rock, props, sign); for (const m of [rock, props, this.gravel]) m.frustumCulled = false; s.add(this.cave, this.gravel); this.cave.visible = this.gravel.visible = false; }
    this.glows = inst(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: this.spot, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), RIBS); this.glows.renderOrder = 3;

    const pts: number[] = []; let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 700; i++) { const a = rnd() * 6.283, d = 60 + rnd() * 120; pts.push(Math.cos(a) * d, Math.sin(a) * d * 0.8, -rnd() * 260 + 40); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    this.stars = new T.Points(sg, new T.PointsMaterial({ color: 0xfff0d8, size: 1.5, sizeAttenuation: false, fog: false })); s.add(this.stars, this.air.group);
    const sky = new T.Mesh(new T.SphereGeometry(300, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { map: { value: nebula() }, uFog: world.uFog }, vertexShader: 'varying vec2 vU; void main() { vU = uv * vec2(2.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D map; uniform vec3 uFog; varying vec2 vU; void main() { gl_FragColor = vec4(texture2D(map, vU).rgb * (0.55 + uFog * 1.6) + uFog * 0.35, 1.0); }' })); sky.renderOrder = 1; sky.frustumCulled = false; s.add(sky);
    this.planet = new T.Group(); const globe = new T.Mesh(new T.SphereGeometry(21, 40, 28), gasGiant()); globe.rotation.z = 0.3;
    const ring = new T.Mesh(new T.RingGeometry(26, 42, 72), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vP; void main() { float r = length(vP); float a = 0.35 + 0.3 * sin(r * 2.1) + 0.25 * sin(r * 5.3 + 1.0); a *= smoothstep(26.0, 28.0, r) * smoothstep(42.0, 38.0, r) * step(0.06, abs(r - 35.0) * 0.1); gl_FragColor = vec4(0.86, 0.74, 0.6, clamp(a, 0.0, 0.85)); }' })); ring.rotation.set(1.25, 0.35, 0); this.planet.add(globe, ring);
    this.planet.position.set(74, 44, -230); s.add(this.planet);

    this.blob = new T.Mesh(new T.PlaneGeometry(2.3, 2.3), new T.MeshBasicMaterial({ color: 0x05030a, map: this.spot, transparent: true, depthWrite: false, opacity: 0.75 })); this.blob.rotation.x = -Math.PI / 2; s.add(this.blob); this.aura.rotation.x = -Math.PI / 2; this.aura.visible = false; s.add(this.aura); this.trail.frustumCulled = false; this.trail.renderOrder = 2; this.trail.visible = false; s.add(this.trail);
    this.pulse = new T.Mesh(new T.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending })); this.pulse.visible = false; s.add(this.pulse);
    const pool = (make: () => T.Object3D, warm = 3) => new Pool(make, s, warm);
    this.pools = { forms: pool(makeForms, 8), vending: pool(makeVending, 8), snot: pool(makeSnot), gate: pool(makeGate), buggy: pool(makeBuggy), pod: pool(makePod), biter: pool(makeBiter), grandad: pool(makeGrandad), chain: pool(makeChain), junior: pool(makeJunior),
      boy: pool(makeBoy), wrecker: pool(makeWrecker), bucket: pool(makeBucket), elf: pool(makeElf), fence: pool(makeFence), disc: pool(makeDisc), portal: pool(makePortal), swarm: pool(makeSwarm), eggs: pool(makeEggs), tail: pool(makeTail) };
    const goods = (k: Treasure) => { const l = inst((LOOT_MAKERS[k]().children[0] as T.Mesh).geometry, painted, LOOT_MAX); l.count = 0; return l; };
    this.loot = { tooth: goods('tooth'), ration: goods('ration'), coffee: goods('coffee'), seal: goods('seal'), blueprint: goods('blueprint') };

    const gift = (k: Power) => () => { const g = new T.Group(), item = POWER_MAKERS[k](); item.name = 'item'; item.position.y = 1.0; g.add(item, part(card, new T.MeshBasicMaterial({ color: POWER_GLOW[k], map: this.spot, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), 0, 1.15, -0.4, 2.9, 3.3, 1)); return g; };
    const five = <X,>(f: (k: Power) => X) => ({ beer: f('beer'), toaster: f('toaster'), halo: f('halo'), magnet: f('magnet'), watch: f('watch') });
    this.gifts = five((k) => new Pool(gift(k), s, 1));
    // While one is on, a small copy floats over his head. The toaster goes on his back instead.
    this.badges = five((k) => { const b = POWER_MAKERS[k](); b.visible = false; return b; });
    for (const k in this.badges) this.badges[k as Power].traverse((o) => { if (o instanceof T.Mesh) o.material = painted; });
    this.bubble = part(ball, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float vR; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix) * normal); vR = 1.0 - abs(dot(n, normalize(cameraPosition - p.xyz))); gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying float vR; void main() { float r = vR * vR * vR; gl_FragColor = vec4(1.0, 0.78 + r * 0.2, 0.3 + r * 0.4, 0.07 + r * 0.8); }' }), 0, 1.0, 0, 2.7, 2.7, 2.7); this.bubble.visible = false;
    for (const x of [-0.22, 0.22]) { const j = part(cone, new T.MeshBasicMaterial({ color: C.hot, transparent: true, opacity: 0.9 }), x, 0, 0, 0.3, 1.3, 0.3); j.rotation.x = Math.PI; this.jets.add(j); } this.jets.visible = false; 

    this.cans = inst(solid(new T.CylinderGeometry(0.11, 0.11, 0.3, 12), { rough: 0.2, metal: 0.7, wear: 0 }), new Surf(0xffffff), 14); this.cans.visible = false;
    for (let i = 0; i < 14; i++) { this.cans.setColorAt(i, new T.Color([0xffd23f, 0x3fd0c9, 0xffffff, 0xff8a00][i % 4])); this.canV.push(new T.Vector3((rnd() - 0.5) * 7, 2 + rnd() * 4, 1 + rnd() * 6)); }

    this.chunks = inst(solid(bevelled(1, 1, 1, 0.12), { rough: 0.45, metal: 0.2, wear: 0.6 }), new Surf(0xffffff), BURSTS * CHUNKS); this.chunks.visible = false;
    for (let i = 0; i < BURSTS * CHUNKS; i++) { this.chunks.setColorAt(i, this.tint.set(0xffffff)); this.chunkV.push({ v: new T.Vector3((rnd() - 0.5) * 9, 2 + rnd() * 6, 9 + rnd() * 9), s: new T.Vector3(0.18 + rnd() * 0.5, 0.14 + rnd() * 0.3, 0.12 + rnd() * 0.3) }); }
    this.fire.frustumCulled = false; this.fire.visible = false; s.add(this.fire, this.jet, this.sideJet, this.sentryJet, this.post.root, this.rope); this.sideJet.visible = this.sentryJet.visible = false; this.rope.visible = false; this.jet.visible = false;

    // He is seen from behind the thing that chases him, so it closes in round the edges of the screen.
    { let t = 0; try { t = Number(localStorage.getItem('spacemarun.tier')) || 0; } catch { /* private window */ } if (t) { this.tier = this.from = Math.min(3, t - 1); setLite(this.tier >= 2); this.ratio = Math.min(this.ratio, [2, 1.5, 1.5, 1.1][this.tier]); } } // one step better than last time, in case it was a bad day
    this.gum = new T.Mesh(ringStrip(), new T.ShaderMaterial({ depthTest: false, transparent: true, uniforms: { uC: { value: new T.Color(C.gum) }, uLump: { value: 1 }, uDetail: world.uDetail }, vertexShader: GUM_VERT, fragmentShader: GUM_FRAG })); this.gum.renderOrder = 10;
    this.gum.frustumCulled = false; this.jaws.add(this.gum); this.jaws.position.z = -1; this.jaws.visible = false; this.cam.add(this.jaws);
    this.scenery(s); this.arrive(0); s.add(this.floorMarks, this.airMarks, this.prints.mesh, this.quick.root, this.blast.root, this.star.mesh); this.floorMarks.renderOrder = -2; this.airMarks.renderOrder = 4; this.mood('station', 1);
    this.hunt('gulp'); this.resize();
    this.cave.visible = this.gravel.visible = true; this.gl.compile(s, this.cam); this.cave.visible = this.gravel.visible = false; // so the first fall doesn't hitch
  }

  // Seen from the front on the title screen, she is the whole problem.
  /** Puts him in this class's armour. Each suit is built the first time it is needed. */
  private made(kind: Class) {
    const old = this.heroes[kind]; if (old) return old; const h = this.heroes[kind] = makeHero(kind);
    h.root.traverse((o) => { if (o instanceof T.Mesh && o.material === painted) o.material = this.skin; }); h.wear(0); return h;
  }
  /** Scenery for each place: frame, then things outside it. Built a piece at a time on the title screen, so nothing has to wait for it. */
  private kits: T.BufferGeometry[][] = PLACES.map(() => []); private outer: T.InstancedMesh[] = []; private floors: T.Texture[] = []; private prints = new Prints(); private landmark!: T.Mesh; private posters!: T.InstancedMesh; private here = -1; private seed = 0;
  /** Builds one more piece, this place first. False once there is nothing left to do. */
  private construct(first = 0) { for (let i = 0; i < PLACES.length; i++) { const p = (first + i) % PLACES.length, k = this.kits[p]; if (k.length < PLACES[p].build.length) { k.push(PLACES[p].build[k.length]()); return true; } if (!this.floors[p]) { this.gl.initTexture((this.floors[p] = floor(p))); return true; } } for (const k of HUNTERS) if (!this.beasts[k]) { this.beast(k); return true; } return false; }
  private scenery(s: T.Scene) {
    this.home = [this.pillars.geometry, this.roof.geometry, this.walls.geometry, this.farPillars.geometry, this.farWalls.geometry];
    for (let i = 0; i < 3; i++) { const o = new T.InstancedMesh(box, new Surf(0xffffff, {}, { plain: true }), RIBS * 2); o.frustumCulled = false; o.count = 0; s.add(o); this.outer.push(o); }
    this.landmark = new T.Mesh(box, painted); this.landmark.frustumCulled = false; this.landmark.visible = false; s.add(this.landmark);
    const g = new T.PlaneGeometry(1, 1); g.setAttribute('aCell', new T.InstancedBufferAttribute(new Float32Array(16), 2)); this.posters = new T.InstancedMesh(g, new T.ShaderMaterial({
      uniforms: { map: { value: signs() }, uFog: world.uFog }, vertexShader: `attribute vec2 aCell; varying vec2 vU; varying float vD; void main() { vU = vec2((uv.x + aCell.x) / 4.0, 1.0 - (1.0 - uv.y + aCell.y) / ${PLACES.length}.0); vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vD = length(p.xyz); gl_Position = projectionMatrix * p; }`,
      fragmentShader: 'uniform sampler2D map; uniform vec3 uFog; varying vec2 vU; varying float vD; void main() { gl_FragColor = vec4(mix(texture2D(map, vU).rgb * 0.92, uFog, smoothstep(40.0, 112.0, vD)), 1.0); }' }), 8);
    this.posters.frustumCulled = false; this.posters.count = 0; s.add(this.posters);
  }
  private home: T.BufferGeometry[] = [];
  private arrive(p: number) {
    if (p === this.here) return; this.here = p; while (this.kits[p].length < PLACES[p].build.length) this.construct(p); if (!this.floors[p]) this.construct(p); world.uFloor.value = this.floors[p]; world.uTread.value = p ? 0 : 1; world.uBed.value.copy(BED[p]); const k = this.kits[p], h = this.home;
    this.pillars.geometry = p ? k[0] : h[0]; this.roof.geometry = p ? k[1] : h[1]; this.walls.geometry = p ? k[2] : h[2]; this.farPillars.geometry = p ? far(k[0]) : h[3]; this.farWalls.geometry = p ? far(k[2]) : h[4]; this.landmark.geometry = k[3]; this.outer.forEach((o, i) => { o.geometry = k[4 + i]; });
    if (p) MOOD.station = PLACES[p].look; else MOOD.station = PLACES[0].look; MOOD.cave = { ...MOOD.station, ...CAVE };
  }
  /** Things outside, picked and turned by where they stand, so nine metres never look like the last nine. */
  private outside(dist: number, on: boolean, hidden: (z: number) => boolean) {
    const n = [0, 0, 0]; let signs = 0; const cell = this.posters.geometry.getAttribute('aCell') as T.InstancedBufferAttribute;
    if (on) for (let i = -1; i < (this.tier < 3 ? RIBS : 7); i++) {
      const rib = Math.floor(dist / RIB) + i, at = rib * RIB + 4.5; if (hidden(at)) continue; const y = this.level(at), z = dist - at;
      for (const s of [0, 1]) { let r = Math.imul(rib * 2 + s + 1, 2654435761) ^ this.seed; r = Math.imul(r ^ (r >>> 15), 2246822519) >>> 0; const kind = r % 3, tall = 0.8 + ((r >>> 8) % 100) / 200;
        this.m.compose(this.v.set(0, y, z), this.q.setFromEuler(this.e.set(0, s ? Math.PI : 0, 0)), this.s.set(1 + ((r >>> 16) % 100) / 500, tall, 1)); this.outer[kind].setMatrixAt(n[kind]++, this.m); }
      if (rib % 4 === 2 && signs < 8) { this.m.compose(this.v.set(0, y + 8.8 + this.lift * 5, z), this.q.identity(), this.s.set(4.6, 1.44, 1)); this.posters.setMatrixAt(signs, this.m); cell.setXY(signs++, ((rib >> 2) + this.seed) & 3, this.here); }
    }
    this.outer.forEach((o, i) => { o.count = n[i]; o.instanceMatrix.needsUpdate = true; }); this.posters.count = signs; this.posters.instanceMatrix.needsUpdate = cell.needsUpdate = true;
  }
  dress(kind: Class) {
    if (this.hero?.kind === kind) return; const old = this.hero;
    if (old) { if (!this.lined) old.root.removeFromParent(); for (const l of old.lost) l.removeFromParent(); }
    const h = this.hero = this.made(kind);
    this.heroShade = []; h.root.traverse((o) => { if (o.name === 'shade') this.heroShade.push(o); });
    h.root.add(...Object.values(this.badges), this.bubble); h.torso.add(this.jets); this.jets.position.set(0, kind === 'assault' ? 0.5 : 0.8, kind === 'assault' ? 0.6 : 0.8); h.wear(0); this.scene.add(h.root, ...h.lost); this.stage = 0;
  }
  /** Picks who chases him from here on. */
  hunt(who: Hunter) {
    this.hunter = who; let r = this.rims[who];
    if (!r) { const o = makeRim(who); r = this.rims[who] = { ...o, mesh: new T.InstancedMesh(o.geo, new Surf(0xffffff, {}, { transparent: true }), o.n) }; r.mesh.renderOrder = 11; r.mesh.frustumCulled = false; this.jaws.add(r.mesh); }
    for (const k of HUNTERS) if (this.rims[k]) this.rims[k]!.mesh.visible = k === who; this.gumC.set(r.color); (this.gum.material as T.ShaderMaterial).uniforms.uLump.value = r.lump;
  }
  /** It shows itself for a moment as the run starts. */
  peek() { this.peeking = 1.9; } private peeking = 0;
  private gumC = new T.Color(C.gum);
  private beast(who: Hunter) { let b = this.beasts[who]; if (!b) { b = this.beasts[who] = makeBeast(who); b.body.visible = b.props.visible = false; this.scene.add(b.body, b.props); } return b; }
  /** Only the one on stage may be seen. */
  private show(who: Hunter | null, props = false) { for (const k of HUNTERS) { const b = this.beasts[k]; if (b) { b.body.visible = k === who; b.props.visible = k === who && props; } } }

  private put(i: T.InstancedMesh, n: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    i.setMatrixAt(n, this.m.compose(this.v.set(x, y, z), this.q.identity(), this.s.set(sx, sy, sz)));
  }

  resize() {
    const w = innerWidth || 1, h = innerHeight || 1, a = w / h; this.portrait = a < 0.9;
    this.gl.setPixelRatio(this.ratio); this.gl.setSize(w, h, false); this.cam.aspect = a;
    if (this.film) this.film.shots[this.film.shots.length - 1] = { ...this.rest(), t: OPENING }; else { this.cam.fov = this.wide(); } this.cam.updateProjectionMatrix();
  }
  private wide() { return Math.min(84, Math.max(58, (2 * Math.atan(Math.tan((21 * Math.PI) / 180) / (innerWidth / (innerHeight || 1))) * 180) / Math.PI)); }
  /** Puts everything away. A new run numbers its things from 0 again, so nothing old may stay out. */
  private clear() { this.live.clear(); for (const k in this.loot) this.loot[k as Treasure].count = 0; for (const set of [this.pools, this.gifts]) for (const p of Object.values(set) as Pool[]) p.keep(this.live); }
  bump(v: number) { if (!this.calm) this.shake = Math.max(this.shake, v); }
  reset() { this.clear(); this.quick.clear(); this.blast.clear(); this.star.clear(); this.mood('station', 1); this.squirtAt = -9; this.jet.visible = false; this.bite = 0; this.shake = 0; this.cans.visible = this.chunks.visible = false; for (const b of this.bursts) b.at = -9; const h = this.hero; this.stage = 0; this.aim = 0; this.guardAt = this.hitAt = this.pulseAt = this.boostAt = -9; this.face = Math.PI; h.wear(0); this.ward(true, 0); for (const l of h.lost) l.visible = false; this.lift = 0; this.big = 1; this.plain(); if (this.lined) { this.lined = false; this.aura.visible = false; for (const k in this.heroes) { const o = this.heroes[k as Class]!; o.root.scale.setScalar(1); if (o !== h) o.root.removeFromParent(); } this.station(true); this.resize(); } if (this.staged) { this.staged = false; this.station(true); this.resize(); } this.show(null); if (this.stand1) this.stand1.visible = false; for (const k in this.hats) this.hats[k as Class]!.visible = false; h.root.rotation.set(0, 0, 0); h.root.scale.set(1, 1, 1); h.root.visible = true; h.body.rotation.set(0, 0, 0); }

  /** His blaster: a stream of water down his lane. */
  squirt(lane: number, reach: number, now: number, shoulder = false) { if (shoulder) { Object.assign(this.side, { at: now, x: laneX(lane), far: reach }); return; } this.squirtAt = now; this.squirtX = laneX(lane); this.squirtFar = reach; }
  /** The gun on his shoulder, and the sentry gun up ahead. z is a place on the track. */
  private side = { at: -9, x: 0, far: 0 }; private sentry = { at: -9, x: 0, z: 0 }; private sideJet = this.wet.clone(); private sentryJet = this.wet.clone(); private post = makeSentry();
  volley(lane: number, z: number, now: number) { this.sentry = { at: now, x: laneX(lane), z }; }
  /** Drops the sentry gun out of the sky, swings it round to whatever it is shooting at, and leaves it behind when he has run past. */
  private guns(sim: Sim, dist: number, y: number, now: number) {
    const h = this.hero, t = (now - this.side.at) / 0.18, on = !!h.turret && t >= 0 && t < 1; if (h.turret) { const d = on ? Math.atan2(this.side.x - sim.x, Math.max(4, this.side.far)) : 0; h.turret.rotation.set(0, 0, 0); if (sim.cls) { h.turret.getWorldQuaternion(this.aimP).invert(); this.aimQ.setFromAxisAngle(this.aimV.set(0, 1, 0), -d); h.turret.quaternion.copy(this.aimP.multiply(this.aimQ)); } h.turret.position.z = 0.3 + (on ? (1 - t) * 0.12 : 0); }
    this.sideJet.visible = on; if (on) { h.root.updateMatrixWorld(true); this.stream(this.sideJet, h.turret!.localToWorld(this.v.copy(h.spout)), this.s.set(this.side.x, y + 1.05, -Math.max(2, this.side.far)), t, 0.18); }
    const p = this.post, ahead = sim.post - dist, up = sim.turret > 0 ? TURRET - sim.turret : 99, there = sim.cls === 'techmarine' && sim.post > 0 && ahead > -6; p.root.visible = there; this.sentryJet.visible = false; if (!there && sim.turret <= 0) return;
    const fall = unit(up / TURRET_LANDS); p.root.position.set(0, this.path(sim.post) + (1 - fall * fall) * 30, -ahead);
    const s = this.sentry, u = (now - s.at) / 0.17, shooting = u >= 0 && u < 1, yaw = shooting ? Math.atan2(-s.x, s.z - sim.post) : Math.PI + Math.sin(now * 2) * 0.5; let turn = yaw - p.top.rotation.y; turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2; p.top.rotation.y += turn * (shooting ? 0.6 : 0.1);
    if (shooting && fall >= 1) { p.root.updateMatrixWorld(true); this.stream(this.sentryJet, p.top.localToWorld(this.v.set(0, 0.28, -1.15)), this.s.set(s.x, this.path(s.z) + 1, dist - s.z), u, 0.34); }
  }
  /** One splash of water on its way from a to b. */
  private stream(jet: T.Mesh, a: T.Vector3, b: T.Vector3, t: number, wide: number) {
    const w = wide * (1 - t * 0.5), head = unit(0.25 + t * 2.5), tail = unit(t * 1.8 - 0.8); this.look.lerpVectors(a, b, tail); b.lerpVectors(a, b, head); a.copy(this.look); jet.visible = true;
    jet.position.copy(a).add(b).multiplyScalar(0.5); jet.scale.set(w, w, Math.max(0.01, a.distanceTo(b))); jet.lookAt(b);
  }
  /** The water, from wherever the end of the gun is to whatever it hit. */
  private spray(y: number, now: number) {
    const t = (now - this.squirtAt) / 0.18, on = t >= 0 && t < 1; this.jet.visible = on; if (!on) return;
    const h = this.hero; h.root.updateMatrixWorld(true); const a = h.gun.localToWorld(this.v.copy(h.muzzle)), b = this.s.set(this.squirtX, y + 1.05, -Math.max(2, this.squirtFar)); this.stream(this.jet, a, b, t, h.kind === 'sniper' ? 0.27 : 0.2);
  }
  /** Turns him at the waist: x bends, y twists. */
  private twist(x: number, y: number) { const t = this.hero.torso, p = this.aimV.set(0, 1.12, 0); t.rotation.set(x, y, 0, 'YXZ'); t.position.copy(p).sub(p.clone().applyEuler(t.rotation)); }
  private aimV = new T.Vector3(); private aimD = new T.Vector3(); private aimQ = new T.Quaternion(); private aimP = new T.Quaternion(); private aim = 0;
  /** Swings an arm so that its hand ends up in this direction from the shoulder. k: how much of the way there. */
  private reach(arm: T.Object3D, to: T.Vector3, k: number) { const h = this.hero, v = this.aimV.copy(to).sub(arm.position).normalize(); this.aimQ.setFromUnitVectors(this.fist.copy(h.hand).normalize(), v); arm.quaternion.slerp(this.aimQ, k); }
  private fist = new T.Vector3(); private spotR = new T.Vector3(); private spotL = new T.Vector3();
  /**
   * Shooting, with all of him. The hips open a little, the waist does most of the turn, the head
   * goes the rest of the way, both hands come to the gun, and the kick runs back through his chest.
   * Runs after the running pose and blends over it, so his legs never miss a step.
   */
  private shoot(sim: Sim, now: number, dt: number) {
    const h = this.hero, held = sim.gun > 0, t = now - this.squirtAt, on = held || (t >= 0 && t < 0.3);
    this.aim = on ? Math.min(1, Math.max(this.aim, 0.12) + dt / 0.085) : Math.max(0, this.aim - dt / 0.3); h.gun.visible = this.stage < 2 || this.aim > 0; h.gun.quaternion.copy(h.rest); h.gun.position.copy(h.hand);
    if (this.aim <= 0) return;
    const k = on ? ease(this.aim) : this.aim * this.aim * (3 - 2 * this.aim), kick = held ? 0.35 + Math.sin(now * 95) * 0.25 : t < 0.03 ? t / 0.03 : unit(1 - (t - 0.03) / 0.2) ** 2, hard = h.kind === 'heavy' ? 1.7 : h.kind === 'sniper' ? 1.9 : h.kind === 'tactical' ? 1.5 : 1.1;
    // How far round he has to come. Lying down he shoots past his own head instead.
    const away = sim.slide > 0 ? 0 : unit(this.face / Math.PI), open = away * 0.42 * k, waist = away * 1.0 * k; /* side on, so the gun, both hands and his chest stay in view */ h.root.rotation.y += open; this.twist((-0.1 * away + kick * hard * 0.2) * k, waist - kick * hard * 0.16 * k); h.root.position.z += kick * hard * 0.07;
    // Which way the target is, as seen from his chest.
    const d = this.aimD.set(0, 0, -1).applyQuaternion(this.aimP.copy(h.root.quaternion).multiply(h.body.quaternion).multiply(h.torso.quaternion).invert());
    const low = h.kind === 'heavy' ? 1.24 : 1.46, across = Math.abs(d.x), right = this.spotR.set(0.24 - across * 0.06, low, -0.05 - across * (this.stage >= 2 ? 0.45 : h.kind === 'heavy' ? 0.58 : 0.52)).addScaledVector(d, 0.5 * (1 - across) - kick * hard * 0.09), [al, ar] = h.arms; this.reach(ar, right, k);
    // The gun points at the target whatever the arm is doing, and jumps up a little.
    const level = this.aimP.setFromUnitVectors(this.aimV.set(0, 0, -1), d); this.aimQ.copy(ar.quaternion).invert().multiply(level).multiply(this.turn(-1, 0, 0, -kick * hard * 0.22)); h.gun.quaternion.slerp(this.aimQ, k);
    const way = h.kind === 'bulwark' && this.stage < 2 ? 'shield' : h.tool && this.stage < 2 ? 'hammer' : this.stage >= 4 ? 'modest' : 'both';
    if (way === 'both') { // the other hand goes to wherever on the gun it can reach
      const from = this.spotR.copy(h.hand).applyQuaternion(ar.quaternion).add(ar.position), len = h.hand.length(); let best = 9, at = 0; const most = h.rifled ? 0.45 : h.kind === 'heavy' ? 0.5 : 0.08;
      for (let i = 0; i <= 5; i++) { const s = (i / 5) * most, off = Math.abs(this.aimV.copy(from).addScaledVector(d, s).distanceTo(al.position) - len); if (off < best) { best = off; at = s; } }
      this.reach(al, this.spotL.copy(from).addScaledVector(d, at), k);
    } else if (way === 'shield') this.reach(al, this.spotL.set(-0.62, 1.2, -0.4), k); // fires past the edge of it
    else if (way === 'hammer') this.reach(al, this.spotL.set(-0.75, 1.15, -0.3), k);
    // Eyes on the target. The head gets there first.
    const first = Math.min(1, k * 1.5), hr = h.head.rotation; hr.set(mix(hr.x, Math.max(-0.9, Math.min(0.9, Math.asin(d.y))) - kick * 0.12, first), mix(hr.y, sim.slide ? 0 : Math.atan2(-d.x, -d.z), first), mix(hr.z, 0, first));
  }
  private turnQ = new T.Quaternion(); private turn(x: number, y: number, z: number, a: number) { return this.turnQ.setFromAxisAngle(this.aimV.set(x, y, z), a); }
  private rope = part(box, new T.MeshBasicMaterial({ color: 0xe8d9b0 }), 0, 0, 0);
  private jet = this.wet; private squirtAt = -9; private squirtX = 0; private squirtFar = 0;
  /** The Sniper's cloak: 1 is solid. The blending is always on, so switching it never has to build a new shader. */
  private ghost(k: number) { const s = this.skin; s.blendAlpha = k; s.transparent = k < 1; }
  /** Slowly repaints the station for whoever has taken it over. */
  private mood(who: Mood, k: number) {
    const raid = who !== 'station' && who !== 'cave', own = this.here > 0 && raid, m = own ? blend(MOOD[who], MOOD.station) : MOOD[who], to = (c: T.Color, hex: number) => c.lerp(this.tint.set(hex), k);
    to(this.scene.background as T.Color, m.sky); (this.scene.fog as T.Fog).color.copy(this.scene.background as T.Color);
    for (const [mesh, hex] of [[this.pillars, m.pillar], [this.roof, m.pillar], [this.walls, m.wall], [this.deck, m.floor], ...this.outer.map((o) => [o, this.here ? m.wall : 0xffffff] as const)] as const) to((mesh.material as Surf).color, hex);
    to(world.uLamp.value, m.lamp); to(world.uSky.value, m.air); to(world.uGround.value, m.bounce); const f = (this.scene.background as T.Color); world.uFog.value.copy(f).convertLinearToSRGB(); (this.glows.material as T.MeshBasicMaterial).color.copy(world.uLamp.value).multiplyScalar(0.3);
  }

  /** He just went through something. */
  burst(kind: Kind, lane: number, z: number, now: number, bits = BITS[kind]) {
    const n = this.nextBurst; this.nextBurst = (n + 1) % BURSTS; Object.assign(this.bursts[n], { at: now, x: laneX(lane), z });
    for (let i = 0; i < CHUNKS; i++) this.chunks.setColorAt(n * CHUNKS + i, this.tint.set(bits[i % bits.length]));
    this.chunks.instanceColor!.needsUpdate = true;
  }
  /** One layer flies off. */
  private loose = 0;
  strip(stage: number, x: number, y: number, now: number) { this.star.start(now, x, y); this.stage = stage; this.hitAt = now; this.hitX = x; this.hitY = y; this.loose = stage - 1; this.hero.wear(stage); this.hero.lost.forEach((l, i) => { l.visible = i === stage - 1; }); }
  private debris(dist: number, now: number) {
    let any = false;
    this.bursts.forEach((b, n) => {
      const t = now - b.at, on = t >= 0 && t < 1.1; any ||= on;
      for (let i = 0; i < CHUNKS; i++) {
        const { v, s } = this.chunkV[n * CHUNKS + i];
        this.m.compose(this.v.set(b.x + v.x * t, this.level(b.z) + Math.max(0.1, 0.4 + (i % 6) * 0.3 + v.y * t - 13 * t * t), dist - b.z - v.z * t), this.q.setFromEuler(this.e.set(v.x * t * 2, v.z * t, v.y * t)), this.s.copy(s).multiplyScalar(on ? unit((1.1 - t) * 3) : 0));
        this.chunks.setMatrixAt(n * CHUNKS + i, this.m);
      }
    });
    this.chunks.visible = any; if (any) this.chunks.instanceMatrix.needsUpdate = true;
    const l = this.hero.lost[this.loose], t = now - this.hitAt; if (!l) return;
    const side = this.hitX > 0.5 ? -1 : 1; l.visible = t < 1.1; l.position.set(this.hitX + side * 2.6 * t, this.hitY + 1.3 + 5.4 * t - 6.5 * t * t, -0.6 - 2.5 * t + 5 * t * t); l.rotation.set(t * 7, t * 4, side * t * 5);
  }

  /** The Bulwark's own shield: glowing while it will take a hit, switched off until it is back. */
  private ward(up: boolean, now: number, full = 1) { const w = this.hero.ward; if (!w) return; w.off.visible = !up; (w.off.material as T.ShaderMaterial).uniforms.uK.value = full; w.rim.forEach((m, i) => { m.visible = up; (m.material as T.MeshBasicMaterial).opacity = (i ? 0.32 : 0.75) + Math.sin(now * 5) * (i ? 0.14 : 0.2); }); }
  /** Back to an ordinary, unassisted marine. */
  private plain() { this.ghost(1); this.hero.turret?.rotation.set(0, 0, 0); this.side.at = this.sentry.at = -9; this.boomAt = -9; this.fire.visible = this.sideJet.visible = this.sentryJet.visible = this.post.root.visible = false; for (const k in this.badges) this.badges[k as Power].visible = false; this.bubble.visible = this.jets.visible = false; this.skin.color.set(0xffffff); }
  private powers(sim: Sim, now: number, dt: number) {
    const on = (k: Power) => sim.power[k] > 0 && (sim.power[k] > 75 || Math.sin(now * 16) > -0.2); // flickers just before it stops
    let n = 0; for (const k of ['beer', 'halo', 'magnet', 'watch'] as const) { const b = this.badges[k]; b.visible = on(k); if (sim.power[k] > 0) { b.scale.setScalar(k === 'halo' ? 0.8 : k === 'beer' ? 0.42 : 0.55); b.position.set(0, 2.45 + n++ * 0.55 + Math.sin(now * 4) * 0.05, 0); b.rotation.y = k === 'halo' ? 0 : now * 3; } }
    const t = this.badges.toaster; t.visible = sim.power.toaster > 0; this.hero.plate.visible = this.stage < 2; this.ward(sim.shielded, now, 1 - Math.max(0, sim.shieldAt - sim.dist) / sim.shieldEvery); this.jets.visible = t.visible || now - this.boostAt < 0.4 || (this.blast.far(now) > 0.72 && this.blast.far(now) < 1.25 && sim.y > 0) || (sim.slamming && sim.vy > 0); if (this.jets.visible) { t.position.set(0, 1.35, 1.15); t.scale.setScalar(0.75); this.jets.children.forEach((j, i) => { const kick = unit(1.25 - this.blast.far(now)) * 1.6 * Number(this.blast.far(now) < 1.25); j.scale.set(0.3, 1.2 + kick + Math.sin(now * 45 + i * 2) * 0.35, 0.3); }); }
    this.bubble.visible = on('halo') || now - this.guardAt < 0.7 || (sim.ram > 0 && (sim.ram > 60 || Math.sin(now * 16) > -0.2)); this.bubble.scale.setScalar(2.75 + Math.sin(now * 6) * 0.08);
    if (on('beer')) this.skin.color.setRGB(0.55, 1.5, 0.5); else this.skin.color.set(0xffffff);
    { const t = now - this.hitAt; if (t >= 0 && t < 0.09) this.skin.color.setScalar(9); else if (t >= 0 && sim.safeTicks > 0 && t < 1.3 && t % 0.2 < 0.1) this.skin.color.multiplyScalar(this.calm ? 1.7 : 3.2); } // white at first, then blinking for as long as nothing can hurt him
    this.big += ((sim.power.beer > 0 ? 1.4 : 1) - this.big) * Math.min(1, dt * 9); this.hero.root.scale.setScalar(this.big);
  }

  /** A ring that races out along the floor: orange for a slam, green for a scan, a small one when a perk kicks in. */
  /** The Vanguard's quick step. x: where he set off from. */
  dash(now: number, x: number) { this.quick.start(now, x); }
  private quick = new Dash();
  /** The Assault jumps off thin air. */
  leap(now: number) { this.blast.start(now); }
  private blast = new Blast();
  private star = new Star();
  ring(what: 'slam' | 'scan' | 'guard', now: number) { this.pulseAt = now; this.pulseFar = { slam: 30, scan: 60, guard: 5 }[what]; (this.pulse.material as T.MeshBasicMaterial).color.set({ slam: 0xff9a3c, scan: 0x5cff8f, guard: 0xffc22e }[what]); }
  /** The Bulwark's shield just took a hit for him. */
  guard(now: number) { this.guardAt = now; this.ring('guard', now); }
  private guardAt = -9;
  /** The safe path: a green ribbon along the floor that hops over whatever he has to jump. */
  private trail = ribbon();
  private lead(sim: Sim, dist: number, now: number) {
    const on = sim.scan > 0 && sim.way.length > 1; this.trail.visible = on; if (!on) return;
    const at = this.trail.geometry.getAttribute('position') as T.BufferAttribute, col = this.trail.geometry.getAttribute('color') as T.BufferAttribute, way = sim.way, last = way[way.length - 1].z, hop = sim.speed * 0.28;
    const good = way[sim.wayAt]?.lane === sim.lane ? 1 : 0.55, out = (sim.scanFor - sim.scan) * 2, going = sim.scan < 90 ? 0.55 + 0.45 * Math.cos(sim.scan * 0.42) : 1; let n = Math.max(1, sim.wayAt - 1);
    for (let i = 0; i <= TRAIL; i++) {
      const d = i * TRAIL_STEP - 1, z = dist + d; while (n < way.length - 1 && way[n].z < z) n++;
      const a = way[n - 1], b = way[n], from = a.z + 2, to = Math.max(from + 3, Math.min(b.z - 4, from + 12)), t = unit((z - from) / (to - from)), x = mix(laneX(a.lane), laneX(b.lane), t * t * (3 - 2 * t));
      let y = 0; for (const s of [a, b]) if (s.o && !s.o.broken && SHAPE[s.o.kind].need === 'jump') y = Math.max(y, 1.5 * (1 - ((z - s.z - lead(s.o.kind, s.z - dist)) / hop) ** 2));
      const c = unit((TRAIL * TRAIL_STEP - 6 - d) / 22) * unit((d + 1) / 2) * unit((out - d) / 6) * unit((last - z) / 4) * going * good * (0.72 + 0.28 * Math.max(0, Math.sin(z * 0.55 - now * 13)) ** 2);
      for (let k = 0; k < 2; k++) { at.setXYZ(i * 2 + k, x + (k ? 0.5 : -0.5), this.path(z) + 0.06 + y, -d); col.setXYZW(i * 2 + k, 0.1, 1, 0.32, c); }
    }
    at.needsUpdate = col.needsUpdate = true;
  }
  /** A gold glow around his feet: the special is ready. */
  private aura = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xffc22e, map: this.spot, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  boost(now: number) { this.boostAt = now; }
  private kickAt = -9;
  /** The Vanguard has landed. */
  kick(now: number) { this.kickAt = now; this.ring('slam', now); }
  /** The Heavy's explosive bullet: a row of fireballs that runs away down his lane. */
  boom(lane: number, now: number) { this.boomAt = now; this.boomX = laneX(lane); }
  private boomAt = -9; private boomX = 0; private fire = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }), FIRES * 2);
  private flames(dist: number, now: number) {
    const u = now - this.boomAt, on = u >= 0 && u < 0.95, m = this.fire; m.visible = on; if (!on) return;
    for (let i = 0; i < FIRES * 2; i++) {
      const n = i >> 1, core = i & 1, z = 4 + n * 6.2, t = unit((u - n * 0.045) / 0.45), big = t <= 0 || t >= 1 ? 0 : (0.5 + ease(t) * 1.5) * (core ? 0.55 : 1), heat = (1 - t) ** 1.5;
      this.m.compose(this.v.set(this.boomX + Math.sin(n * 2.3) * 0.25, this.path(dist + z) + 0.9 + t * 0.7, -z), this.q.setFromEuler(this.e.set(n, u * 3, n * 2)), this.s.setScalar(big)); m.setMatrixAt(i, this.m); m.setColorAt(i, core ? this.tint.setRGB(1.6 * heat, 1.2 * heat, 0.5 * heat) : this.tint.setRGB(1.1 * heat, 0.36 * heat, 0.05 * heat));
    }
    m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true;
  }
  private ripple(x: number, y: number, now: number) {
    const t = (now - this.pulseAt) / 0.7, on = t >= 0 && t < 1, p = this.pulse; p.visible = on; if (!on) return;
    p.position.set(x, y + 0.06, 0); p.scale.setScalar(1 + ease(t) * this.pulseFar); (p.material as T.MeshBasicMaterial).opacity = (1 - t) * 0.8;
  }
  private tier = 0;
  private settle(tier: number, save = false) {
    this.tier = tier; this.ratio = Math.min(devicePixelRatio || 1, [2, 1.5, 1.5, 1.1, 0.8][tier]); setLite(tier >= 2); this.glows.visible = tier < 2; this.resize();
    if (save) try { localStorage.setItem('spacemarun.tier', String(tier)); } catch { /* private window */ }
  }
  /** Eases off if this device can't keep up. */
  private pace(dt: number) {
    if (dt > 0.2 || this.fixed) return;
    this.frames++; this.spent += dt; if (dt > 0.0205) this.slowFrames++;
    if (this.frames < 90) return;
    const mean = this.spent / this.frames, slow = this.slowFrames > 45; this.frames = this.slowFrames = this.spent = 0; if (!slow) return;
    // First a little less sharp, then the cheap surfaces, then less sharp again. The next visit starts one step above where this one ended.
    // If easing off twice bought nothing, the phone is holding the speed down itself (Low Power Mode does), so give the looks back.
    if (this.tier === this.from) this.first = mean; else if (this.tier >= this.from + 2 && mean > this.first * 0.93) { this.fixed = true; this.settle(this.from, true); return; }
    if (this.tier < 4) this.settle(this.tier + 1, true);
  }
  private spent = 0; private first = 0; private from = 0; private fixed = false;

  /** Height of the floor at this point of the course, measured from the floor he is on. */
  private level(z: number) { const h = this.hole; return !h ? 0 : (z < h.lip ? 0 : -DROP) + (this.dist >= h.land ? DROP : 0); }
  /** The same, but through the air where the floor is missing. */
  private path(z: number) { const h = this.hole; return h && z > h.lip && z < h.land ? this.level(0) - DROP * ((z - h.lip) / FALL) ** 2 : this.level(z); }
  private world(sim: Sim, dist: number, now: number, flat = sim.flat) {
    const hole = this.hole = flat ? null : holeFrom(dist); this.dist = dist; this.fell = this.path(dist);
    const plank = (m: T.Mesh, a: number, b: number, y: number, long: number) => { a = Math.max(a, dist - 20); b = Math.min(b, dist + 180); m.visible = b > a; if (b > a) { m.position.set(0, y, dist - (a + b) / 2); m.scale.z = (b - a) / long; } };
    if (hole) { plank(this.deck, -99, hole.lip, this.level(0), 200); plank(this.deck2, hole.end, 1e9, this.level(hole.end), 200); plank(this.gravel, hole.lip - 1, hole.end, this.level(hole.end), 1); } else { plank(this.deck, -99, 1e9, 0, 200); this.deck2.visible = this.gravel.visible = false; }
    this.cave.visible = !!hole && hole.lip < dist + 125; if (hole) this.cave.position.set(0, this.level(hole.end), dist - hole.lip);
    this.seed = sim.seed; const next = !!hole && dist > hole.lip + 9, leg = hole ? legAt(hole.lip) + (next ? 1 : 0) : 0; this.arrive(flat ? 0 : route(sim.seed, leg)); /* the new place stands ready at the far end of the cave */ const hidden = (at: number) => !!hole && (next ? at < hole.end : at > hole.lip);
    this.prints.lay(this.here, sim.seed, dist, (at) => this.level(at), (at) => !!hole && (hidden(at) || (at > hole.lip && at < hole.end))); this.outside(dist, !flat, hidden); this.stars.visible = this.planet.visible = PLACES[this.here].sky; { const from = !hole ? 0 : next ? hole.end : leg ? holeFrom(hole.lip - 520).end : -999, a = from + 150, b = from + 330, at = dist < a + 20 ? a : b, l = this.landmark; l.visible = !flat && !hidden(at) && at - dist < 124 && at - dist > -20 && leg > 0; if (l.visible) { l.position.set(0, this.level(at), dist - at); l.rotation.y = at === a ? 0 : Math.PI; } }
    const ro = dist % RIB, top = 5.6 + this.lift * 5; world.uRib.value = 1 + ro; world.uRoof.value = top - 0.45; world.uDist.value = dist % 44;
    for (let i = 0; i < RIBS; i++) { const z = 10 - (i * RIB - ro), at = dist - z, y = this.level(at), under = !!hole && at > hole.lip && at < hole.end, on = under || hidden(at) ? 0 : 1; const n = i < NEAR; this.put(n ? this.pillars : this.farPillars, n ? i : i - NEAR, 0, y, z, on, on, on); this.put(n ? this.walls : this.farWalls, n ? i : i - NEAR, 0, y, z, on, on, on); this.put(this.roof, i, 0, y + top, z, on, on, on); this.put(this.glows, i, 0, under ? y + 4.9 : y + top - 0.5, z + 0.3, i >= 6 || (!under && !on) || (under && at < hole!.land + 2) ? 0 : under ? 1.9 : 7, under ? 1.7 : 1.7, 1); }
    this.farPillars.instanceMatrix.needsUpdate = this.farWalls.instanceMatrix.needsUpdate = this.pillars.instanceMatrix.needsUpdate = this.walls.instanceMatrix.needsUpdate = this.roof.instanceMatrix.needsUpdate = this.glows.instanceMatrix.needsUpdate = true;
    this.air.show(this.tier < 2 && !(hole && hole.lip < dist + 50 && hole.end > dist - 12), now);
    this.floorMarks.count = this.airMarks.count = 0; this.live.clear();
    for (const o of sim.obstacles) if (!o.broken && o.z - dist < SEEN && !(SHAPE[o.kind].hangs && o.z - dist < -1.2)) { // hanging things would swing right through the camera
      this.live.add(o.id); const g = this.pools[o.kind].get(o.id); this.pose(o, g, o.z - dist, now); this.pools[o.kind].shadows(g, o.z - dist < (this.tier < 2 ? 30 : 12)); this.sign(sim, o, o.z - dist, now); }
    for (const k in this.pools) this.pools[k as Kind].keep(this.live);
    for (const k in this.loot) this.loot[k as Treasure].count = 0;
    for (const c of sim.lootList) if (!c.taken && c.z - dist < SEEN) {
      const d = c.z - dist, k = sim.dead ? 0 : sim.pulling ? ease(unit(1 - d / 12)) : c.high ? 0 : this.lure(sim, c.lane, d), l = this.loot[c.what]; if (l.count >= LOOT_MAX) continue;
      l.setMatrixAt(l.count++, this.m.compose(this.v.set(mix(laneX(c.lane), sim.x, k), mix(this.path(c.z) + (c.high ? FLY_Y + 0.9 : 0.8) + Math.sin(now * 5 + c.z) * 0.1, this.fell + sim.y + 1, k), -d), this.q.setFromEuler(this.e.set(0, Math.sin(now * 2.5 + c.z * 0.4) * 0.9, 0)), this.s.setScalar(LOOT_SIZE[c.what]))); l.instanceMatrix.needsUpdate = true;
      this.mark(this.airMarks, MARK.ring, 1, unit((48 - d) / 14), this.v.x, this.v.y, this.v.z - 0.1, 1.35 + Math.sin(now * 6 + c.z) * 0.06);
    }
    this.live.clear();
    for (const p of sim.pickups) if (!p.taken) { this.live.add(p.id); const g = this.gifts[p.what].get(p.id), i = g.getObjectByName('item')!; const up = this.lure(sim, p.lane, p.z - dist); g.position.set(mix(laneX(p.lane), sim.x, up), this.path(p.z) + up * sim.y, dist - p.z); i.rotation.y = now * 2.4; i.position.y = 1.05 + Math.sin(now * 4) * 0.12; this.mark(this.airMarks, MARK.ring, 1, unit((60 - p.z + dist) / 14), g.position.x, g.position.y + 1.05, g.position.z - 0.1, 2.2 + Math.sin(now * 6) * 0.1); }
    for (const k in this.gifts) this.gifts[k as Power].keep(this.live);
    this.debris(dist, now);
    this.planet.position.x = 74 - (dist % 6000) * 0.012;
  }

  /** 0 to 1: how far something on the floor has come up to him. While he floats, everything in his lane does. */
  private lure(sim: Sim, lane: number, d: number) { return sim.aloft ? ease(unit(1 - d / 14)) * unit((1.7 - Math.abs(laneX(lane) - sim.x)) / 0.9) : 0; }
  /** One coloured mark. Colours: 0 red, dodge it. 1 gold, grab it. 2 blue, shoot it. */
  private mark(set: T.InstancedMesh, shape: number, color: number, alpha: number, x: number, y: number, z: number, size: number, long = size) {
    if (alpha <= 0 || set.count >= set.instanceMatrix.count) return; const a = set.geometry.getAttribute('aMark') as T.InstancedBufferAttribute, n = set.count++;
    a.setXYZW(n, shape, color, alpha, 0); a.needsUpdate = true; this.put(set, n, x, y, z, size, set === this.airMarks ? long : 1, long); set.instanceMatrix.needsUpdate = true;
  }
  /** Tells him what to do about it: a red glow on the floor, or a blue target if his blaster works on it. */
  private sign(sim: Sim, o: Obstacle, d: number, now: number) {
    if (d < 0 || o.hit) return; const s = SHAPE[o.kind], z = -(d + lead(o.kind, d)), seen = unit((52 - d) / 14) * unit((d - 0.5) / 2);
    if (!s.foe) { this.mark(this.floorMarks, MARK.glow, 0, seen * 0.7, laneX(o.lane), this.level(o.z) + 0.035, z + 0.3, 2.7, s.half * 2 + 2.6); return; }
    const lane = laneNow(o, d), locked = lane === sim.lane && -z < 30 && sim.shots > 0, tall = o.kind === 'elf', pulse = locked ? 1 + Math.sin(now * 18) * 0.07 : 1.12;
    this.mark(this.airMarks, MARK.target, 2, seen * (locked ? 1 : 0.6), laneX(lane), this.level(o.z) + (tall ? 1.35 : o.kind === 'swarm' ? 0.5 : 0.7), z + 0.7, (tall ? 2.3 : 1.9) * pulse);
  }

  /**
   * Movement is for show: whatever it does on the way, each obstacle is exactly where
   * the rules say by the time he gets there. d: metres left until then.
   */
  private pose(o: Obstacle, g: T.Object3D, d: number, now: number) {
    const near = d - SHAPE[o.kind].half - 0.3, kid = (n: string) => g.getObjectByName(n)!, t = now + o.id;
    switch (o.kind) {
      case 'vending': kid('tip').rotation.set(0, 0, 0); break;
      case 'snot': g.scale.set(1 + Math.sin(t * 5) * 0.03, 1 + Math.sin(t * 7) * 0.14, 1); break;
      case 'gate': kid('rays').scale.y = 1; kid('rays').children.forEach((c, i) => { c.scale.y = 0.09 + Math.sin(now * 22 + i * 2) * 0.03; }); break;
      case 'buggy': g.rotation.set(near < 12 ? -0.06 : 0, near < 12 ? Math.sin(t * 9) * 0.06 : 0, Math.sin(t * 31) * 0.02); break; // revs, then goes for it
      case 'boy': case 'biter': { const h = Math.abs(Math.sin(t * 6.5)), k = Math.min(1, Math.max(0, near) / 5); kid('hop').position.y = h * 0.75 * k; kid('hop').scale.set(1 + (1 - h) * 0.1, 0.9 + h * 0.14, 1); break; }
      case 'grandad': case 'bucket': kid('stomp').rotation.set(0, Math.sin(t * 4) * 0.1, Math.sin(t * 4) * 0.07); kid('stomp').position.y = Math.abs(Math.sin(t * 4)) * 0.1; break;
      case 'pod': { const y = Math.max(0, near - 13) * 0.75, land = unit((13 - near) / 2); kid('fall').position.y = y; kid('fall').scale.set(1 + Math.sin(land * Math.PI) * 0.14, 1 - Math.sin(land * Math.PI) * 0.2, 1); kid('flame').visible = y > 0; kid('flame').scale.y = 1.5 + Math.sin(now * 40) * 0.3; kid('mark').scale.setScalar(1 + Math.sin(now * 10) * 0.08); break; }
      case 'chain': case 'wrecker': case 'tail': kid('swing').rotation.z = Math.sin(t * 3.4) * (o.kind === 'wrecker' ? 0.13 : 0.17); break;
      case 'elf': { const k = unit((15 - d) / 4), b = kid('leap'); b.position.set((laneX(laneNow(o, 99)) - laneX(o.lane)) * (1 - k), Math.sin(k * Math.PI) * 1.5 + Math.abs(Math.sin(t * 6)) * 0.12, 0); b.rotation.set(0, k * Math.PI * 2, 0); break; } // one twirl, for style
      case 'disc': kid('spin').rotation.set(0.12, now * 20, 0); break;
      case 'portal': kid('swirl').children.forEach((c, i) => { const k = i ? 1 - ((i - 1 + (now * 1.4) % 1) / 3) : 1; c.scale.set(1.24 * k, 2.32 * k, 0.02); }); break; // frames that sink away into it
      case 'swarm': g.children.forEach((c, i) => { c.position.y = Math.abs(Math.sin(t * 9 + i * 1.3)) * 0.22; c.position.x = Math.sin(t * 5 + i * 2) * 0.07; }); break;
      case 'junior': { const u = unit((16 - near) / 4); kid('burst').scale.set(1, 1 + Math.sin(u * Math.PI) * 0.25, 1); kid('burst').position.y = (u - 1) * 2.0; kid('burst').rotation.set(0, 0, Math.sin(t * 5) * 0.08 * u); kid('rubble').position.y = u < 1 ? Math.abs(Math.sin(now * 30)) * 0.09 : 0; break; }
    }
    g.position.set(laneX(o.lane), this.level(o.z), -(d + lead(o.kind, d)));
  }

  /**
   * Every stage of undress has its own way to run, jump and duck.
   * back: he runs backward, eyes on Gulp, so his legs go round the other way. Positive x swings a limb to his front.
   */
  private runPose(speed: number, dt: number, air: boolean, slide: number, scared: number, fly = false, back = true) {
    const h = this.hero, b = h.body, [l, r] = h.legs, [kl, kr] = h.knees, [al, ar] = h.arms; this.phase += dt * speed * 1.2; this.airT = air ? this.airT + dt : 0;
    const p = this.phase, sn = Math.sin(p), cs = Math.cos(p) * (back ? -1 : 1), bob = Math.abs(sn), roll = p * 0.55, turn = Math.min(1, this.airT / 0.6) * Math.PI * 2, lean = back ? 0.12 : -0.2;
    b.rotation.order = 'XYZ'; b.rotation.set(lean, 0, 0); b.position.set(0, 0, 0); h.head.rotation.set(0, 0, 0); this.twist(0, 0);
    const legs = (x: number, y: number, z = 0, bend = -0.45, bend2 = bend) => { l.rotation.set(x, 0, -z); r.rotation.set(y, 0, z); kl.rotation.x = bend; kr.rotation.x = bend2; };
    const stride = (reach: number, q = sn, c = cs) => legs(0.12 + q * reach, 0.12 - q * reach, 0.05, -0.25 - Math.max(0, c) * 1.25, -0.25 - Math.max(0, -c) * 1.25); // the foot that is travelling is the one that lifts
    const arms = (x: number, z: number, x2 = x, z2 = z) => { al.rotation.set(x, 0, -z); ar.rotation.set(x2, 0, z2); }; // z: 0 = down, pi = straight up, negative = across his body
    switch (this.stage) {
      case 0: { // Full armour. A proper soldier's run, until Gulp gets close. Then: arms up, flapping.
        const flap = ease(unit((scared - 0.3) / 0.35)), up = 2.5, still = h.rifled ? 1 : h.kind === 'heavy' ? 0.15 : 0.35; // hammers and shields swing less
        arms(mix(-sn * 0.62 * still - 0.1, sn * 0.6, flap), mix(0.2, up + Math.cos(p * 1.1) * 0.22, flap), mix(sn * (h.kind === 'heavy' ? 0.08 : 0.45) - (h.kind === 'heavy' ? 0.05 : 0.25), -Math.sin(p * 0.9 + 0.8) * 0.7, flap), mix(0.2, up + Math.sin(p * 1.1) * 0.22, flap));
        if (h.kind === 'heavy' && flap < 0.5) al.rotation.set(0.42 + sn * 0.05, 0.15, 0.5); // it takes both hands
        if (slide) { b.rotation.x = 1.3; b.position.set(0, 0.32, -0.8); legs(0.1, -0.1, 0.1, -0.2, -0.5); h.head.rotation.x = -0.5; arms(0.3, 0.7); } // flat on his backpack
        else if (air) legs(1.15, -0.35, 0.08, -1.5, -0.9);
        else { stride(0.72); b.position.y = bob * 0.07 - 0.03; b.rotation.z = sn * 0.05; b.rotation.y = -sn * 0.12; }
        break;
      }
      case 1: // No helmet. One hand guards the hairdo, the other waves the blaster.
        if (slide) { b.rotation.x = -1.42; b.position.set(0, 0.42, 1.0); legs(-0.15 + sn * 0.2, -0.15 - sn * 0.2); arms(0.4, 2.5); h.head.rotation.x = 0.9; } // belly flop
        else if (air) { legs(0.2, -0.6, 0.05, -1.2, -0.4); arms(0.2, 2.2, 0.1, 2.6); b.rotation.x = 0.3; } // superhero, briefly
        else { stride(0.8); arms((h.kind === 'tactical' ? 0.5 : 0.1) + Math.sin(p * 2) * 0.08, h.kind === 'tactical' ? 2.1 : 1.1, sn * 0.5, 1.7 + Math.sin(p * 1.3) * 0.4); b.rotation.set(lean * 1.8, sn * 0.15, 0); b.position.y = bob * 0.08 - 0.03; }
        break;
      case 2: // No top. Freezing: shivers and scurries like a penguin.
        if (slide) { b.rotation.set(-1.45, roll, 0); b.position.set(0, 0.36, 1.0); legs(0.1, -0.1, 0, -0.1); arms(0, 3.0); } // barrel roll
        else if (air) { legs(0, 0, 0.75, -0.1); arms(0, 2.25); b.rotation.x = 0; } // star jump
        else { const q = Math.sin(p * 1.6), c = Math.cos(p * 1.6) * (back ? -1 : 1); stride(0.45, q, c); arms(0.55 + Math.sin(p * 3.2) * 0.2, -0.45); b.position.set(Math.sin(p * 5) * 0.025, Math.abs(q) * 0.05 - 0.02, 0); b.rotation.set(-0.12, q * 0.12, 0); } // hugging himself
        break;
      case 3: // Down to his pants. Knees high, both arms going like windmills.
        if (slide) { b.rotation.x = 0.95; b.position.set(0, -0.5, -0.9); legs(0.55 + sn * 0.15, 0.55 - sn * 0.15, 0.25, -0.1); arms(0, 2.5 + sn * 0.2); h.head.rotation.x = -0.5; } // on his bum, wheee
        else if (air) { legs(1.4, -1.4, 0, 0); arms(0, 1.75); b.rotation.x = 0; h.head.rotation.x = 0.2; } // ballet
        else { legs(0.6 + sn * 0.95, 0.6 - sn * 0.95, 0.1, -0.5 - Math.max(0, sn) * 1.2, -0.5 - Math.max(0, -sn) * 1.2); arms(-p * 1.1, 0.35, -p * 1.1 + Math.PI, 0.35); b.rotation.x = 0.15; b.position.y = bob * 0.14; }
        break;
      default: // Nothing left. One hand in front, one behind, knees together.
        if (slide) { b.rotation.order = 'ZYX'; b.rotation.set(0, roll * 1.3, Math.PI / 2); b.position.set(1.0, 0.36, 0); legs(0, 0, 0, -0.1); arms(0, 0.05); } // rolls sideways like a log
        else if (air) { b.rotation.x = turn; b.position.set(0, 1 - Math.cos(turn), -Math.sin(turn)); legs(1.9, 1.9, 0, -1.6); arms(1.3, -0.3); h.head.rotation.x = -0.5; } // somersault, sorry
        else { const q = Math.sin(p * 1.8); legs(q * 0.4, -q * 0.4, -0.05, -0.5 - Math.max(0, q) * 0.6, -0.5 - Math.max(0, -q) * 0.6); arms(0.3, -0.4, -0.5, -0.45); b.rotation.set(0.08, q * 0.2, q * 0.12); b.position.y = Math.abs(q) * 0.05 - 0.04; }
    }
    if (fly) { // hanging off a toaster, whatever he is or isn't wearing
      b.rotation.order = 'XYZ'; b.rotation.set(-0.35, 0, Math.sin(p * 0.4) * 0.12); b.position.set(0, 0, 0); legs(-0.1 + Math.sin(p) * 0.45, -0.1 - Math.sin(p) * 0.45, 0.1, -0.6); h.head.rotation.set(0.3, 0, 0);
      arms(0.3, this.stage < 4 ? 1.7 + Math.sin(p * 0.7) * 0.3 : 0.5);
    }
    h.censor.rotation.z = Math.sin(p * 1.8 + 1) * 0.07; h.cloth.forEach((c, i) => { const f = i ? 1 : -1; c.rotation.x = slide ? 0 : -f * (0.22 + bob * 0.16) - b.rotation.x; });
  }
  /** He runs backward to keep an eye on Gulp, but now and then he checks where he is going. */
  private glance(now: number, slide: number) {
    const t = now % 3.6, k = Math.min(unit((t - 2.5) / 0.16), unit((3.35 - t) / 0.16)), side = Math.floor(now / 3.6) % 2 ? 1 : -1, h = this.hero.head.rotation;
    if (slide) return; h.y = side * ease(k) * 2.35 + (1 - k) * Math.sin(now * 2.1) * 0.12; if (k > 0.5) h.x = 0;
  }

  /** k: 0 = open wide off screen, 1 = shut. */
  private setJaws(k: number, now: number) {
    this.jaws.visible = k > 0.02; if (!this.jaws.visible) return;
    const hh = Math.tan((this.cam.fov * Math.PI) / 360), hw = hh * this.cam.aspect, open = k < 0.6 ? mix(1.75, 0.98, k / 0.6) : mix(0.98, 0, (k - 0.6) / 0.4);
    const rx = Math.max(0.001, hw * open * 1.12), ry = Math.max(0.001, hh * open * 1.12), len = Math.min(hw, hh) * 0.5;
    ((this.gum.material as T.ShaderMaterial).uniforms.uC.value as T.Color).copy(this.gumC).lerp(this.dark, unit((k - 0.85) / 0.15)); this.shapeJaws(rx, ry, 3 * (hw + hh));
    const rim = this.rims[this.hunter]!;
    for (let i = 0; i < rim.n; i++) {
      const o = rim.at(i, rim.n), a = o.a, c = Math.cos(a), sn = Math.sin(a), f = rim.shape(a), l = len * o.k * rim.long * (1 + Math.sin(now * 13 + i) * 0.05) * Math.min(1, Math.min(rx, ry) / len / 0.9), n = Math.hypot(c / rx, sn / ry), dx = c / rx / n, dy = sn / ry / n;
      rim.mesh.setMatrixAt(i, this.m.compose(this.v.set(c * rx * f - dx * l * rim.poke, sn * ry * f - dy * l * rim.poke, 0), this.q.setFromEuler(this.e.set(0, 0, Math.atan2(dy, dx) + Math.PI / 2 + o.tilt + Math.sin(now * 9 + i * 2) * 0.05)), this.s.set(Math.min(l * rim.wide, rx * 0.3), l, l * rim.wide * 0.5)));
    }
    rim.mesh.instanceMatrix.needsUpdate = true;
  }
  private shapeJaws(rx: number, ry: number, far: number) {
    const p = this.gum.geometry.getAttribute('position') as T.BufferAttribute;
    for (let i = 0; i <= RING; i++) { const a = (i / RING) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = this.rims[this.hunter]!.shape(a); p.setXYZ(i * 2, c * rx * f, s * ry * f, 0); p.setXYZ(i * 2 + 1, c * far, s * far, 0); }
    p.needsUpdate = true;
  }

  /** Where each one stands on the title screen: x is to the right on the screen, y the height of his stand. */
  private lined = false; private spots: { x: number; y: number; z: number }[] = []; private stands: T.Object3D[] = []; private stage0 = new T.Group(); private cap!: T.Mesh; private grown = CLASSES.map(() => 1);
  private station(on: boolean) { if (!on) this.air.group.visible = false; for (const o of [this.landmark, this.posters, this.prints.mesh, ...this.outer]) if (!on) o.visible = false; else if (o !== this.landmark) o.visible = true; for (const o of [this.pillars, this.walls, this.farPillars, this.farWalls, this.roof]) o.visible = on; this.glows.visible = on && this.tier < 2; this.stage0.visible = !on; if (!on) this.deck.visible = this.deck2.visible = this.cave.visible = this.gravel.visible = false; }
  /** Fits all of them into this part of the screen, and says where each of them ended up. */
  lineup(at: { x: number; y: number; width: number; height: number }) {
    if (!this.stands.length) {
      for (let i = 0; i < CLASSES.length; i++) { const p = part(drum, mat(0x7c91a3, { rough: 0.6, metal: 0.1 }), 0, 0, 0); this.stands.push(p); this.stage0.add(p); }
      this.cap = part(drum, mat(0x5fb4e0, { rough: 0.3, wear: 0, glow: 0.25 }), 0, 0, 0, 2.06, 0.14, 2.06); this.stage0.add(this.cap, part(box, mat(0x2c343e), 0, -5.5, 1.6, 40, 10, 7)); this.scene.add(this.stage0);
    }
    const tall = innerWidth < innerHeight * 0.9, wide = tall ? 7.75 : 11.4, high = tall ? 6.4 : 4.6, low = tall ? -0.62 : -1; // names go under their feet, never over them
    this.spots = tall ? [-2.95, -0.98, 0.98, 2.95].map((x) => ({ x, y: 3.3, z: 0.7 })).concat([-2.45, 0, 2.45].map((x) => ({ x, y: 0, z: 0 }))) : CLASSES.map((_, i) => ({ x: (i - 3) * 1.6, y: i % 2 ? 0.9 : 0, z: i % 2 ? 0.9 : 0 }));
    if (!this.lined) for (const k of CLASSES) { const h = this.made(k); h.wear(0); h.plate.visible = true; for (const l of h.lost) l.visible = false; this.scene.add(h.root); }
    this.lined = true; this.station(false);
    const w = innerWidth, h = innerHeight, px = Math.min(at.width / wide, at.height / high), half = Math.tan((21 * Math.PI) / 180), far = h / (2 * half * px), middle = low + high / 2 - (h / 2 - at.y - at.height / 2) / px;
    this.cam.fov = 42; this.cam.updateProjectionMatrix(); this.cam.position.set(0, middle, -far); this.cam.rotation.set(0, Math.PI, 0);
    return this.spots.map((s, i) => {
      this.stands[i].scale.set(1.9, s.y + 0.5, 1.9); this.stands[i].position.set(-s.x, (s.y - 0.5) / 2, s.z);
      const k = px * (far / (far + s.z)), y = (v: number) => h / 2 - (v - middle) * k, top = y(s.y + 2.45); return { x: w / 2 + s.x * k, y: top, w: (tall ? (s.y ? 1.92 : 2.38) : 1.56) * k, h: y(s.y - (tall ? 0.08 : 0.1)) - top };
    });
  }
  /** Standing about, breathing. */
  private stand(h: Hero, now: number) {
    const heavy = h.kind === 'heavy', br = Math.sin(now * 2.2) * 0.03; h.body.rotation.set(0, 0, 0); h.body.position.set(0, 0, 0); h.torso.rotation.set(0, 0, 0); h.torso.position.set(0, 0, 0); h.head.rotation.set(0, 0, 0);
    h.legs[0].rotation.set(0, 0, -0.1); h.legs[1].rotation.set(0, 0, 0.1); for (const k of h.knees) k.rotation.x = 0; for (const c of h.cloth) c.rotation.x = 0;
    if (heavy) h.arms[0].rotation.set(0.42, 0.15, 0.5 + br); else h.arms[0].rotation.set(0.12, 0, -0.2 - br); h.arms[1].rotation.set(heavy ? -0.05 : -0.2, 0, 0.2 + br); h.gun.quaternion.copy(h.rest); h.gun.position.copy(h.hand);
  }
  /** Everybody turns round slowly, a little slower while he faces you. The one you picked runs. */
  /** Whoever caught him gets a stage, a curtain and a few seconds. */
  private scene1(u: number, now: number, dt: number) {
    const h = this.hero, b = this.beast(this.hunter);
    if (!this.staged) {
      this.staged = true; this.station(false); this.stage0.visible = false; this.debris(0, now); this.mood('station', 1); for (const l of h.lost) l.visible = false; this.blob.visible = this.star.mesh.visible = this.jet.visible = this.cans.visible = this.chunks.visible = false; this.lift = 0; h.root.rotation.order = 'XYZ';
      if (!this.stand1) { this.stand1 = new T.Mesh(solid(new T.CylinderGeometry(15, 15, 0.4, 64), { rough: 0.7, wear: 0 }), new Surf(0xffffff)); this.stand1.position.set(0, -0.2, 3); this.scene.add(this.stand1); }
      if (!this.hats[h.kind]) { const o = h.lost[0].clone(); o.traverse((k) => { if (k instanceof T.Mesh && k.material === painted) k.material = this.skin; }); this.hats[h.kind] = o; this.scene.add(o); }
      b.body.scale.setScalar(1); b.body.position.set(0, 0, 0);
    }
    this.clear(); this.floorMarks.count = this.airMarks.count = 0; this.stand1!.visible = b.floor >= 0; if (b.floor >= 0) (this.stand1!.material as Surf).color.set(b.floor); this.show(this.hunter, true); this.skin.color.setScalar(1.75);
    const hat = this.hats[h.kind]!, bump = (v: number) => this.bump(v); hat.visible = false; h.root.visible = true; h.root.rotation.set(0, 0, 0);
    const stage: Stage = { h, now, skin: this.skin, helmet: hat, bump, run: (v, scared) => this.runPose(v, dt, false, 0, scared, false, false), stand: () => this.stand(h, now) }; b.act(u, stage);
    this.setJaws(1 - ease(unit(u / 0.4)), now); if (u > 0.4) this.jaws.visible = false;
    const half = Math.tan((21 * Math.PI) / 180), a = this.cam.aspect, low = a > 0.9 ? b.shot.h * 0.13 : 0, far = Math.max((b.shot.h + low * 2) / (2 * half), b.shot.w / (2 * half * a)) + 2.4, j = Math.sin(now * 71) * this.shake * 0.35;
    if (this.cam.fov !== 42) { this.cam.fov = 42; this.cam.updateProjectionMatrix(); } const mid = b.shot.x ?? 0; this.cam.position.set(mid + j, b.shot.y - low + far * 0.1 + j, -far); this.cam.lookAt(mid + j, b.shot.y - low, 0); // wide screens: room for the captions below
    world.uLamp.value.set(0xfff0dc); world.uSky.value.set(0xaab4c8); world.uGround.value.set(0x6a6068); world.uFog.value.set(b.sky).convertLinearToSRGB(); // stage lights
    world.uRib.value = 0.5; world.uRoof.value = 7.5; this.gl.render(this.scene, this.cam);
  }
  title(now: number, dt: number) {
    this.skin.color.setScalar(1.75); this.lift = 0; if (!this.lined) return; this.construct(); // out here there are no lamps right over them
    this.clear(); this.floorMarks.count = this.airMarks.count = 0; this.debris(0, now); this.setJaws(0, now); this.trail.visible = this.pulse.visible = this.rope.visible = this.blob.visible = false; this.station(false);
    CLASSES.forEach((kind, i) => {
      const h = this.made(kind), s = this.spots[i], mine = h === this.hero, a = this.calm ? 0 : now * 1.15 - i * 0.55; if (mine) this.runPose(11, dt, false, 0, 0, false, false); else this.stand(h, now + i);
      this.grown[i] += ((mine ? 1.2 : 1) - this.grown[i]) * Math.min(1, dt * 10); h.root.visible = true; h.root.scale.setScalar(this.grown[i]); h.root.position.set(-s.x, s.y + (mine ? 0.08 : 0), s.z); h.root.rotation.set(0, a - 0.5 * Math.sin(a), 0);
      if (mine) { this.cap.position.set(-s.x, s.y + 0.01, s.z); this.aura.visible = true; this.aura.position.set(-s.x, s.y + 0.1, s.z); this.aura.scale.setScalar(4 + Math.sin(now * 5) * 0.3); }
    });
    { const b = this.beast(this.hunter), [size, up, back] = b.title; this.show(this.hunter); b.idle(this.calm ? 0 : now); b.body.scale.setScalar(size); b.body.position.set(Math.sin(now * 1.1) * 0.25, this.hunter === 'gulp' ? this.spots[1].y + 0.6 - 3.4 * size : up, back + Math.sin(now * 1.1) * 0.5); }
    world.uFog.value.set(0x0b1a26).convertLinearToSRGB(); world.uLamp.value.set(0xe6f2ff).multiplyScalar(1.35); world.uSky.value.set(0x6d93ae); world.uGround.value.set(0x3a4654); // an armoury at night
    world.uRib.value = 1; world.uRoof.value = this.spots[1].y + 3.4; this.gl.render(this.scene, this.cam); // no pace(): this says nothing about how a run will do
  }

  /** How tall the things are that only a second jump clears, in metres. */
  private static readonly TALL: Partial<Record<Kind, number>> = { vending: 3.15, pod: 2.6, grandad: 2.6, bucket: 2.8, junior: 2.55, portal: 3.1, gate: 3.15, disc: 1.9 };
  /** The rules are kinder than the models are short, so on his second jump he is drawn a little higher as he goes over. */
  private boostUp(sim: Sim, dist: number, y: number) {
    if (!sim.leapt || y < 1.3) return y; let up = y; for (const o of sim.obstacles) { const h = View.TALL[o.kind], d = Math.abs(o.z - dist); if (!h || o.broken || d > 5 || Math.abs(laneX(o.lane) - sim.x) > 1.2) continue; const k = ease(unit((5 - d) / 3.6)) * ease(unit((y - 1.3) / 0.8)); up = Math.max(up, y + Math.max(0, h - y) * k); } return up;
  }
  play(sim: Sim, prev: { x: number; y: number; dist: number }, k: number, now: number, dt: number) {
    const x = mix(prev.x, sim.x, k), dist = mix(prev.dist, sim.dist, k), y = this.boostUp(sim, dist, mix(prev.y, sim.y, k)), h = this.hero, hole = sim.flat ? null : holeFrom(dist), falling = !!hole && dist > hole.lip && dist < hole.land, inside = !!hole && dist > hole.lip - 14 && dist < hole.end - 9;
    this.mood(inside ? 'cave' : sim.invasion ?? 'station', Math.min(1, dt * 3)); 
    this.world(sim, dist, now); const fell = this.fell; this.blob.visible = !falling; for (const o of this.heroShade) o.visible = !falling; { const charging = sim.ram > 0; this.face += ((charging ? 0 : Math.PI) - this.face) * Math.min(1, dt * 14); this.runPose(sim.speed * (charging ? 1.3 : 1), dt, y > 0 || falling, sim.slide, charging ? 0 : sim.danger, sim.aloft, !charging);
      if (charging) { if (!sim.slide) h.body.rotation.x = -0.42; h.arms[0].rotation.set(0.35, 0.35, 0.35); } else this.glance(now, sim.slide);
      if (sim.slamming && sim.cls === 'vanguard') { /* the kick, below */ }
      else if (sim.slamming) { const up = sim.vy > 0; h.body.rotation.x = up ? 0.1 : -0.3; h.arms[0].rotation.set(up ? 2.6 : 0.5, 0, up ? -0.3 : 0.2); h.arms[1].rotation.set(up ? 2.6 : 0.2, 0, 0.3); } }
    if (sim.zip > 0) { h.arms[0].rotation.set(3.0, 0, 0.1); h.arms[1].rotation.set(Math.sin(now * 9) * 0.5, 0, 0.9); }
    if (sim.cls === 'vanguard' && ((sim.slamming && !sim.dead) || (sim.zip > 0 && sim.zip < 22) || now - this.kickAt < 0.16)) { h.body.rotation.x = 0.5; h.legs[0].rotation.x = -1.4; h.legs[1].rotation.x = -1.1; for (const n of h.knees) n.rotation.x = 0; h.arms[0].rotation.set(2.7, 0, -0.5); h.arms[1].rotation.set(2.7, 0, 0.5); } // boots first
    this.rope.visible = sim.zip > 0; if (sim.zip > 0) { const a = this.v.set(x + 0.45, y + fell + 2.5, 0), b = this.s.set(0, 6.4 + fell, -34); this.rope.position.copy(a).add(b).multiplyScalar(0.5); this.rope.scale.set(0.05, 0.05, a.distanceTo(b)); this.rope.lookAt(b); }
    this.ripple(x, fell, now); this.flames(dist, now);
    this.powers(sim, now, dt); this.lift += ((sim.aloft ? 1 : 0) - this.lift) * Math.min(1, dt * 5);
    h.root.position.set(x, y + fell, 0); this.bank += ((laneX(sim.lane) - sim.x) * (sim.cls === 'vanguard' ? -0.3 : -0.16) * Math.cos(this.face) - this.bank) * Math.min(1, dt * 18); h.root.rotation.z = this.bank; h.root.rotation.y = this.face + ease(unit((now - this.hitAt) / 0.45)) * Math.PI * 2; // spins out of whatever he just lost
    this.blast.play(x, y + fell, now); { const t = this.blast.far(now) * 1.15; if (t > 0 && t < 1 && y > 0 && !sim.slamming) { const a = -ease(t) * Math.PI * 2; h.body.rotation.x += a; h.body.position.y += 1.2 - 1.2 * Math.cos(a); h.body.position.z -= 1.2 * Math.sin(a); } } // a somersault, round his middle
    this.shoot(sim, now, dt); this.quick.play(h.root, this.skin, x, y + fell, now, this.tier >= 2); this.spray(fell, now); this.guns(sim, dist, fell, now); this.ghost(sim.cloak > 0 && (sim.cloak > 60 || Math.sin(now * 22) > -0.3) ? 0.4 : 1); this.lead(sim, dist, now);
    this.blob.position.set(x, 0.02, 0); this.blob.scale.setScalar(1 / (1 + y * 0.45));
    this.aura.visible = sim.charged && !falling; if (this.aura.visible) { this.aura.position.set(x, 0.035, 0); this.aura.scale.setScalar(3.6 + Math.sin(now * 9) * 0.5); }
    this.peeking -= dt; { const close = Math.max(sim.danger * 0.58, this.peeking > 0 ? 0.4 : 0); this.bite += (close - this.bite) * Math.min(1, dt * (close > this.bite ? 12 : 4)); } this.setJaws(this.bite, now);
    this.shake = Math.max(0, this.shake - dt * 2.2); const j = this.shake + (this.calm ? 0 : sim.danger * 0.1);
    const low = this.path(dist - 5), ahead = this.path(dist + 3) - 0.4 * (this.path(dist) - low);
    this.cam.position.set(x * 0.62 + Math.sin(now * 71) * j * 0.3, low + (this.portrait ? 4.5 : 3.7) + this.lift * 2.6 + Math.sin(now * 57) * j * 0.3, this.portrait ? 6.6 : 5.6);
    this.cam.lookAt(this.look.set(x * 0.7, ahead + (this.portrait ? 0.9 : 0.7) + this.lift * 1.2, -7)); this.star.play(now, this.cam); this.pace(dt); this.gl.render(this.scene, this.cam);
  }

  // ---- the opening shot
  private film: { shots: Shot[]; x: number; y: number; z: number; yaw: number; size: number; lit: boolean; who: { size: number; x: number; y: number; z: number } } | null = null;
  /** Where the camera rests while he runs on the flat, in the middle lane. */
  private rest(): Shot { const p = this.portrait; return { t: 0, at: new T.Vector3(0, p ? 4.5 : 3.7, p ? 6.6 : 5.6), to: new T.Vector3(0, p ? 0.9 : 0.7, -7), fov: this.wide() }; }
  /** Remembers how the line-up looks right now, so that the shot can start from there. */
  depart() {
    const h = this.hero, p = h.root.position, i = CLASSES.indexOf(h.kind), y = this.spots[i].y, c = this.cam.position, b = this.beast(this.hunter).body, end = this.rest(), from: Shot = { t: 0, at: new T.Vector3(c.x - p.x, c.y - y, c.z - p.z), to: new T.Vector3(c.x - p.x, c.y - y, 0), fov: this.cam.fov };
    this.film = { shots: path(from, end, p.x > 0.1 ? -1 : 1, this.portrait), x: p.x, y, z: p.z, yaw: Math.atan2(Math.sin(h.root.rotation.y), Math.cos(h.root.rotation.y)), size: h.root.scale.x, lit: false, who: { size: b.scale.x, x: b.position.x, y: b.position.y, z: b.position.z } }; this.joints = [];
  }
  /** Every joint follows its pose a little late, so that one pose flows into the next. */
  private joints: { o: T.Object3D; q: T.Quaternion; p: T.Vector3 }[] = [];
  private soften(k: number) {
    const h = this.hero; if (!this.joints.length) this.joints = [h.body, h.torso, h.head, ...h.arms, ...h.legs, ...h.knees].map((o) => ({ o, q: o.quaternion.clone(), p: o.position.clone() }));
    for (const j of this.joints) { j.o.quaternion.copy(j.q.slerp(j.o.quaternion, k)); j.o.position.copy(j.p.lerp(j.o.position, k)); }
  }
  /** t: seconds since Run was pressed. It ends exactly where play() takes over. */
  opening(sim: Sim, t: number, now: number, dt: number) {
    const f = this.film!, h = this.hero, b = this.beast(this.hunter), dark = t < LIGHTS;
    if (!dark && !f.lit) { f.lit = true; this.reset(); this.cam.fov = 42; h.plate.visible = true; }
    const ox = dark ? f.x : 0, oy = dark ? f.y : 0, oz = dark ? f.z : 0, go = pacing(t), turn = smooth((t - TURN) / 0.42), come = smooth(t / LIGHTS);
    if (dark) { // still in the armoury
      this.construct(); this.clear(); this.debris(0, now); CLASSES.forEach((kind, i) => { const o = this.made(kind); if (o !== h) this.stand(o, now + i); }); this.aura.scale.setScalar(4 * (1 - come));
    } else {
      const d = -runUp(t, sim.speed); this.world(sim, d, now); this.mood('station', Math.min(1, dt * 5)); this.blob.visible = true; this.blob.position.set(0, 0.02, 0); this.blob.scale.setScalar(1); this.ripple(0, 0, now); this.powers(sim, now, dt);
    }
    // Him: he comes to a stop, faces us, hears it, jumps round and legs it.
    const step = smooth(1 - t / 0.5), hop = Math.sin(unit((t - TURN) / 0.36) * Math.PI) * 0.42;
    if (go > 0) this.runPose(sim.speed * Math.max(0.25, go), dt, false, 0, 0.9 * (1 - go) + sim.danger * go, false, true); else if (step > 0.15) this.runPose(11 * step, dt, false, 0, 0, false, false); else this.stand(h, now);
    if (!go) { h.head.rotation.y = smooth((t - ROAR - 0.06) / 0.2) * 1.15 * Math.sign(f.shots[1].at.x) * -1; h.head.rotation.x = -0.12 * smooth((t - 0.6) / 0.3); if (t > TURN) { h.arms[0].rotation.set(0, 0, -2.5); h.arms[1].rotation.set(0, 0, 2.5); } }
    this.soften(Math.min(1, dt * mix(13, 90, smooth((t - OPENING + 0.7) / 0.5))));
    h.root.position.set(ox, oy + hop + (dark ? 0.08 * (1 - come) : 0), oz); h.root.scale.setScalar(mix(f.size, 1, come)); h.root.rotation.set(0, f.yaw * (1 - smooth(t / 0.7)) + turn * Math.PI, 0); this.face = Math.PI;
    if (!dark) { this.guns(sim, 0, 0, now); h.gun.quaternion.copy(h.rest); h.gun.position.copy(h.hand); h.gun.visible = true; }
    // It: slides in behind him while the lights are out, leans in, and is left behind.
    const lean = smooth((t - ROAR) / 0.22) * (1 - smooth((t - TURN - 0.1) / 0.5)), size = mix(f.who.size, f.who.size * (this.hunter === 'gulp' ? 0.62 : 1), come), up = this.hunter === 'gulp' ? 2.5 - 3.4 * size : -0.2; this.show(t < 2.55 ? this.hunter : null); b.idle(now * 1.6);
    b.body.scale.setScalar(size * (1 + lean * 0.16)); b.body.position.set(mix(f.who.x, ox, come), mix(f.who.y, oy + up, come), mix(f.who.z, oz + (this.hunter === 'gulp' ? 6.6 : 10.5), come) - lean * 1.6 + go * go * 9);
    // The power goes just before we get to him, and comes back with a bang.
    const dip = dark ? 1 - 0.93 * smooth((t - LIGHTS + 0.24) / 0.2) : 1, flash = dark ? 0 : Math.max(0, 1 - (t - LIGHTS) / 0.5) * (Math.sin((t - LIGHTS) * 90) > -0.6 ? 1 : 0.35);
    if (dark) { world.uFog.value.set(0x0b1a26).convertLinearToSRGB(); world.uLamp.value.set(0xe6f2ff).multiplyScalar(1.35 * dip); world.uSky.value.set(0x6d93ae).multiplyScalar(dip); world.uGround.value.set(0x3a4654).multiplyScalar(dip); world.uRib.value = 1; world.uRoof.value = this.spots[1].y + 3.4; }
    this.skin.color.setScalar(dark ? 1.75 * mix(0.35, 1, dip) : mix(1.8 + flash * 0.9, 1, smooth((t - 2.2) / 1)));
    this.peeking -= dt; { const close = this.peeking > 0 ? 0.4 : 0; this.bite += (close - this.bite) * Math.min(1, dt * 5); } this.shake = Math.max(0, this.shake - dt * 2.2); const j = this.shake * 0.12, cam = this.cam, at = (o: (s: Shot) => number) => along(f.shots, t, o), fov = at((s) => s.fov);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } this.setJaws(this.bite, now);
    cam.position.set(ox + at((s) => s.at.x) + Math.sin(now * 71) * j, oy + at((s) => s.at.y) + Math.sin(now * 57) * j, oz + at((s) => s.at.z)); cam.up.set(0, 1, 0); cam.lookAt(this.look.set(ox + at((s) => s.to.x), oy + at((s) => s.to.y), oz + at((s) => s.to.z)));
    this.gl.render(this.scene, cam); if (t >= OPENING - 0.01) { this.show(null); this.film = null; this.resize(); }
  }

  /** t: seconds since the end. Each death is its own little scene. */
  death(sim: Sim, how: Death, t: number, now: number, dt: number) {
    if (t < 0.1) { this.quick.clear(); this.blast.clear(); this.star.clear(); }
    const h = this.hero, p = h.root.position, hx = sim.x; this.trail.visible = this.aura.visible = this.pulse.visible = this.rope.visible = false; h.root.rotation.y = Math.PI; if (t < 0.1) { this.plain(); h.root.scale.setScalar(1); } this.shake = Math.max(0, this.shake - dt * 2.2);
    if (how === 'gulp' && t >= CURTAIN) { this.scene1(t - CURTAIN, now, dt); return; }
    this.world(sim, sim.dist, now); const cam = this.cam.position, sh = Math.sin(now * 71) * this.shake * 0.35;
    if (how === 'gulp') {
      const k = unit(t / (CURTAIN - 0.05)); this.runPose(6, dt, false, 0, 1); p.set(hx, sim.y * (1 - k), k * 1.5); this.setJaws(mix(0.58, 1, k * k), now);
      cam.set(hx * 0.62 + sh, 3.9 + sh, 5.8); this.cam.lookAt(hx, 1, -5);
    } else if (how === 'vending') {
      this.bite += ((t > 1.8 && t < 3 ? 0.5 : 0) - this.bite) * Math.min(1, dt * 5); this.setJaws(this.bite, now); // comes to have a look
      const o = sim.obstacles.find((q) => q.kind === 'vending' && laneX(q.lane) === laneX(sim.lane) && Math.abs(q.z - sim.dist) < 3), tip = o && this.pools.vending.get(o.id).getObjectByName('tip');
      const wob = unit(t / 0.38), fall = unit((t - 0.38) / 0.3), flat = t > 0.66; if (tip) { tip.rotation.x = fall > 0 ? fall * fall * 1.5 : Math.sin(wob * 14) * 0.06; if (flat) tip.rotation.x = 1.5 - Math.abs(Math.sin((t - 0.66) * 14)) * 0.1 * Math.max(0, 1 - (t - 0.66) * 2.5); }
      p.set(laneX(sim.lane), 0, 0.35); h.body.rotation.order = 'XYZ'; h.body.rotation.set(0, wob * Math.PI, 0); h.body.position.set(0, 0, 0); for (const j of [...h.legs, ...h.knees]) j.rotation.x = 0;
      const wave = flat ? Math.sin(t * 9) * 0.35 : 0; h.arms[0].rotation.set(0, 0, -2.7 - wave); h.arms[1].rotation.set(0, 0, 2.7 + wave);
      const thin = this.stage >= 2 ? 1.35 : 1; h.root.scale.set(flat ? 2.1 * thin : 1, flat ? 0.1 : 1, flat ? 2.3 * thin : 1); if (flat) p.z = this.stage >= 2 ? 2.3 : 1.7; // without armour he needs spreading further to stick out
      this.cans.visible = flat; if (flat) { const u = Math.min(t - 0.66, 1.6); for (let i = 0; i < 14; i++) { const c = this.canV[i], hop = Math.abs(c.y * u - 9 * u * u) * Math.max(0, 1 - u * 0.62); this.cans.setMatrixAt(i, this.m.compose(this.v.set(laneX(sim.lane) + c.x * u * 0.55, 0.12 + hop, 2 + c.z * u * 0.4), this.q.setFromEuler(this.e.set(c.x * u * 3, c.z, 1.57)), this.s.setScalar(1))); } this.cans.instanceMatrix.needsUpdate = true; }
      const k = ease(unit(t / 0.8)); cam.set(mix(hx * 0.62, laneX(sim.lane) * 0.7 - 2.4, k) + sh, mix(3.8, 3.3, k) + sh, mix(5.8, 7.6, k)); this.cam.lookAt(laneX(sim.lane), mix(1.1, this.portrait ? 0.4 : 0.9, k), mix(-6, 0.6, k));
    } else {
      this.bite *= 1 - Math.min(1, dt * 5); this.setJaws(this.bite, now);
      const u = Math.max(0, t - 0.25), side = sim.lane === 0 ? -1 : 1; this.runPose(26, dt, false, 0, 1); h.body.rotation.set(unit(t / 0.25) * 1.4 + u * 9, 0, u * 4 * side); h.body.position.y = 0;
      p.set(hx + side * u * u * 9, sim.y + Math.sin(unit(t / 0.25) * Math.PI) * 0.8 + u * 3.6, -u * 11); const sm = Math.max(0.12, 1 - Math.max(0, u - 0.7) * 0.5); h.root.scale.setScalar(sm);
      const seen = Math.min(u, 1.5); cam.set(hx * 0.62 + side * seen * 0.8, (this.portrait ? 4.4 : 3.8) + seen * 0.5, 5.8); { const k = unit(seen * 0.8), x = hx + side * seen * seen * 9, y = sim.y + seen * 3.6; this.cam.lookAt(mix(hx * 0.7, x, k), mix(1, y, k), mix(-7, -seen * 11, k)); }
      if (t > 1.9) { // back again, flat against the glass, and slowly down it
        const k = unit((t - 1.9) / 0.3), hit = t > 2.2 ? Math.exp(-(t - 2.2) * 9) * Math.sin((t - 2.2) * 40) * 0.12 : 0, low = Math.max(0, t - 2.5) ** 2 * 1.5; this.stand(h, now); this.cam.updateMatrixWorld(); p.set(0, -0.58 - low * 0.5, -mix(13, 1.55, k * k)).applyMatrix4(this.cam.matrixWorld);
        h.root.quaternion.copy(this.cam.quaternion).multiply(this.q.setFromAxisAngle(this.v.set(0, 1, 0), Math.PI)); h.root.scale.set(0.55 + hit * 0.5, 0.5 - hit * 0.5, k < 1 ? 0.5 : 0.17); h.body.rotation.set(0, 0, k < 1 ? (1 - k) * 9 : 0.12); h.arms[0].rotation.set(0, 0, -2.1); h.arms[1].rotation.set(0, 0, 2.3); h.legs[0].rotation.set(0, 0, -0.55); h.legs[1].rotation.set(0, 0, 0.5); h.head.rotation.set(0, 0.5, 0);
      }
    }
    this.blob.visible = how !== 'slip' || t < 0.5; if (how === 'slip' && t > 1.9) this.jaws.visible = false; this.blob.position.set(p.x, 0.02, p.z); this.blob.scale.setScalar(1);
    this.gl.render(this.scene, this.cam);
  }
}
