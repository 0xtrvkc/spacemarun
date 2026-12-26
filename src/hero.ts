// Private Spacemarun, once per class: enormous blue armour, tiny helmet, very serious face.
//
// The proportions follow the armour in Space Marine 2, because that is what was asked for:
// half his height is leg, the shoulders are as wide as the rest of him put together, the
// helmet sinks into the collar and the shins flare. All of it is modelled here from scratch.
// Keep the badges ours: fried eggs and bacon. No eagles, skulls, chapter symbols or real names.
import * as T from 'three';
import { Surf } from './surface';
import { C, ball, box, drum, fuse, mat, part, slab } from './build';
import type { Class } from './sim';

/** y, width, depth, then how far that ring sits forward or back and sideways. */
type Ring = [y: number, w: number, d: number, z?: number, x?: number];
/** A solid drawn through a stack of rounded rings: chests, shins, boots, helmets. Higher `square` is boxier. */
function loft(rings: Ring[], square = 2.8, seg = 18): T.BufferGeometry {
  const pos: number[] = [], edge: number[] = [], ix: number[] = [], n = rings.length;
  const point = ([y, w, d, z = 0, x = 0]: Ring, i: number) => { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 2 / square; return [x + Math.sign(c) * Math.abs(c) ** k * w / 2, y, z + Math.sign(s) * Math.abs(s) ** k * d / 2]; };
  rings.forEach((r, j) => { for (let i = 0; i < seg; i++) { pos.push(...point(r, i)); edge.push(j === 0 || j === n - 1 ? 0.9 : 0.05); } });
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg), c = a + seg, d = b + seg; ix.push(a, c, b, b, c, d); }
  for (const j of [0, n - 1]) { const at = pos.length / 3, r = rings[j]; for (let i = 0; i < seg; i++) { pos.push(...point(r, i)); edge.push(0.5); } pos.push(r[4] ?? 0, r[0], r[3] ?? 0); edge.push(0); for (let i = 0; i < seg; i++) { const a = at + i, b = at + ((i + 1) % seg); if (j) ix.push(a, at + seg, b); else ix.push(a, b, at + seg); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('edge', new T.Float32BufferAttribute(edge, 1)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Bends a flat strip along a path of points. Trim, hoses, collars. */
const tube = (points: T.Vector3[], r: number, closed = false, n = 26) => new T.TubeGeometry(new T.CatmullRomCurve3(points, closed), n, r, 6, closed);

/** One shoulder: a dome cut off flat towards the chest and underneath, with a metal rim along both cuts. */
const PAD = { a: 0.215, b: 0.215, c: 0.265, inner: -0.1, under: -0.2 };
const swell = (v: number) => Math.sign(v) * Math.abs(v) ** 0.86; // a little squarer than a ball
function dome(side: number): T.BufferGeometry {
  const g = new T.SphereGeometry(1, 24, 16), p = g.getAttribute('position') as T.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < -0.01) { const w = Math.hypot(x, z) || 1, k = (y < -0.75 ? Math.max(0, (y + 1) / 0.25) : 1) * (1 + Math.min(1, -y / 0.75) * 0.05); x *= k / w; z *= k / w; y = (Math.max(-0.75, y) / 0.75) * (-PAD.under / PAD.b); } else y = swell(y); // straight sides below the middle, like a bell
    p.setXYZ(i, side * Math.max(PAD.inner, swell(x) * PAD.a), y * PAD.b, swell(z) * PAD.c);
  }
  const q = new T.BufferGeometry(), ix = Array.from(g.index!.array); if (side < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  q.setAttribute('position', p); q.setIndex(ix); q.computeVertexNormals(); q.setAttribute('edge', new T.Float32BufferAttribute(new Float32Array(p.count), 1)); return q;
}
function rims(side: number): T.Vector3[][] {
  const { a, b, c, inner, under } = PAD, out: T.Vector3[][] = [[], []], grow = 1.01;
  const depth = (x: number, y: number) => { const flare = y < 0 ? 1 + (y / under) * 0.05 : 1, f = 1 - Math.abs(x / a / flare) ** (2 / 0.86) - Math.max(0, y / b) ** (2 / 0.86); return c * Math.max(0, f) ** 0.43 * grow * flare; };
  for (let i = 0; i <= 14; i++) { const k = i / 14, y = under + (b * 0.985 - under) * Math.sin((k * Math.PI) / 2); out[0].push(new T.Vector3(side * inner, y, -depth(inner, y))); }
  for (let i = 13; i >= 0; i--) { const v = out[0][i]; out[0].push(new T.Vector3(v.x, v.y, -v.z)); }
  const far = a * 1.05;
  for (let i = 0; i <= 12; i++) { const x = inner + (far - inner) * Math.sin((i / 12) * Math.PI / 2); out[1].push(new T.Vector3(side * x, under, -depth(x, under))); }
  for (let i = 11; i >= 0; i--) { const v = out[1][i]; out[1].push(new T.Vector3(v.x, v.y, -v.z)); }
  return out;
}

/** A point on the cloak: u from -1 to 1 across his back, v from 0 at his neck to 1 at the hem. It hangs in folds and has seen better days. */
function drape(u: number, v: number, out = 0): [number, number, number] {
  const hem = 1.12 + Math.sin(u * 7.3) * 0.05 + Math.sin(u * 17.1 + 1) * 0.055 + (Math.abs(u - 0.35) < 0.05 ? -0.2 : 0), fold = Math.sin(u * 9.5 + Math.sin(v * 2.5) * 0.5) * (0.012 + 0.05 * v), wide = 0.47 + 0.12 * v;
  return [u * wide, -v * hem, 0.06 + v * 0.1 - u * u * 0.3 + fold + out];
}
function cloth3(quads: [number, number][], ix: number[], thick: number, out: number) {
  const n = quads.length, pos: number[] = []; for (const o of [out, out - thick]) for (const [u, v] of quads) pos.push(...drape(u, v, o));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('edge', new T.Float32BufferAttribute(new Float32Array(n * 2), 1)); const back: number[] = []; for (let i = 0; i < ix.length; i += 3) back.push(ix[i] + n, ix[i + 2] + n, ix[i + 1] + n); g.setIndex([...ix, ...back]); g.computeVertexNormals(); return g;
}
function sheet() {
  const U = 32, V = 10, at: [number, number][] = [], ix: number[] = []; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) at.push([(i / U) * 2 - 1, j / V]);
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; ix.push(a, c, b, b, c, d); } return cloth3(at, ix, 0.02, 0);
}
/** One patch of camouflage, lying on it. */
function blot(u: number, v: number, w: number, h: number) {
  const at: [number, number][] = [[u, v]], ix: number[] = [], N = 16; for (const k of [0.5, 1]) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, r = k * (1 + 0.28 * Math.sin(a * 3 + u * 9) + 0.12 * Math.sin(a * 5 + v * 7)); at.push([Math.max(-0.98, Math.min(0.98, u + Math.cos(a) * w * r)), v + Math.sin(a) * h * r]); }
  for (let i = 0; i < N; i++) { const a = 1 + i, b = 1 + ((i + 1) % N); ix.push(0, b, a, a, b, a + N, b, b + N, a + N); } return cloth3(at, ix, 0.004, 0.007);
}
const paint = (g: T.BufferGeometry, m: T.Material) => part(g, m, 0, 0, 0);
export const HIP = 1.03, KNEE = 0.41;

export function makeHero(kind: Class) {
  const root = new T.Group(), body = new T.Group(); root.add(body);
  /** Everything above the belt. It turns on its own, so he can aim one way and run another. */
  const torso = new T.Group(); body.add(torso); body.scale.set(...(kind === 'heavy' ? [1.3, 1.18, 1.3] : kind === 'vanguard' ? [1.06, 1.15, 1.06] : [1.15, 1.15, 1.15]) as [number, number, number]);
  const far = kind === 'sniper', tech = kind === 'techmarine'; // far: shoots far. tech: owns a spanner.
  const suit = mat(tech ? 0x1a2242 : 0x2c58bd, { rough: 0.36, metal: 0.4, wear: 1, grain: 'paint' }), dark = mat(tech ? 0x10152b : 0x152c66, { rough: 0.42, metal: 0.4, wear: 1, grain: 'paint' }), joint = mat(C.joint), gold = mat(C.brass), hot = mat(C.hot), lamp = mat(C.lamp, { glow: 0.3, rough: 0.08 }), skin = mat(C.face), ink = mat(0x20151a), white = mat(0xffffff), yolk = mat(0xffc21a), steel = mat(C.steel), iron = mat(0x3a3f55), leather = mat(0x7a4a22), cream = mat(0xd9c9a0), red = mat(C.vend), eye = mat(0xffe02e);
  eye.color.set(far || tech ? 0xff2a1a : 0xff5a1e); const wool = mat(0x4a5538, { rough: 0.95, metal: 0 }), shade2 = mat(0x333c29, { rough: 0.95, metal: 0 }), screen = mat(0x35d06a, { glow: 0.5, rough: 0.1 });
  const add = (to: T.Group, g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const q = part(g, m, x, y, z); q.rotation.set(rx, ry, rz); to.add(q); return q; };
  const disc = (to: T.Group, m: T.Material, r: number, h: number, x: number, y: number, z: number, rx = Math.PI / 2, rz = 0) => { const q = add(to, drum, m, x, y, z, rx, 0, rz); q.scale.set(r * 2, h, r * 2); return q; };
  const block = (to: T.Group, m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const q = add(to, box, m, x, y, z, rx, ry, rz); q.scale.set(w, h, d); return q; };
  const bolt = (to: T.Group, x: number, y: number, z: number, r = 0.018) => to.add(part(ball, steel, x, y, z, r * 2, r * 2, r * 2));
  const egg = (to: T.Group, x: number, y: number, z: number, s: number, ry = 0, rx = 0) => { const e = new T.Group(); e.add(part(ball, white, 0, 0, 0, 0.32, 0.27, 0.06), part(ball, white, 0.1, -0.05, 0, 0.18, 0.16, 0.06), part(ball, white, -0.11, 0.05, 0, 0.16, 0.16, 0.06), part(ball, yolk, 0, 0.01, -0.025, 0.15, 0.15, 0.09)); e.position.set(x, y, z); e.rotation.set(rx, ry, 0); e.scale.setScalar(s); to.add(e); };
  const pads = kind === 'bulwark' ? 1.1 : kind === 'heavy' ? 1.14 : 1, light = kind === 'vanguard', big = kind === 'heavy';

  // Three separate things that can be knocked off: helmet, top, bottoms.
  const shell = new T.Group(), hips = new T.Group(), helmet = new T.Group();

  // ---- bottoms: ribbed joint, belt, codpiece, pouches
  hips.add(paint(loft([[0.92, 0.42, 0.34], [1.0, 0.5, 0.38], [1.12, 0.48, 0.36]]), joint), paint(loft([[0.89, 0.1, 0.14, -0.12], [0.98, 0.2, 0.2, -0.13], [1.09, 0.27, 0.2, -0.13]]), suit), paint(loft([[0.9, 0.16, 0.14, 0.12], [1.0, 0.32, 0.2, 0.12], [1.09, 0.38, 0.18, 0.12]]), suit));
  hips.add(paint(loft([[1.09, 0.54, 0.44], [1.16, 0.54, 0.44]]), leather));
  if (kind === 'bulwark') { block(hips, steel, 0.15, 0.12, 0.03, 0, 1.125, -0.235); block(hips, leather, 0.09, 0.06, 0.035, 0, 1.125, -0.24); }
  else { add(hips, slab(0.17, 0.13, 0.07, 0.02), suit, 0, 1.12, -0.24); disc(hips, dark, 0.04, 0.03, 0, 1.12, -0.28); disc(hips, suit, 0.028, 0.04, 0, 1.12, -0.283); }
  for (const s of [-1, 1]) {
    if (kind !== 'bulwark') { add(hips, slab(0.13, 0.14, 0.09, 0.025), leather, s * 0.18, 1.1, -0.235, 0, s * -0.25); add(hips, slab(0.14, 0.05, 0.1, 0.02), mat(0x5b2a1a), s * 0.18, 1.15, -0.238, 0, s * -0.25); bolt(hips, s * 0.185, 1.12, -0.29, 0.012); }
    add(hips, slab(0.05, 0.24, 0.26, 0.02), suit, s * 0.31, 1.02, 0, 0, 0, s * 0.2); block(hips, dark, 0.02, 0.14, 0.03, s * 0.34, 1.0, -0.05, 0, 0, s * 0.2); // hip guards
    add(hips, slab(0.13, 0.13, 0.08, 0.025), leather, s * 0.16, 1.09, 0.235);
  }
  add(hips, slab(0.12, 0.16, 0.09, 0.025), iron, 0, 1.08, 0.24);

  // ---- top: stomach, barrel chest, collar
  for (let i = 0; i < 4; i++) shell.add(paint(loft([[1.14 + i * 0.045, 0.43 + i * 0.015, 0.33 + i * 0.01], [1.175 + i * 0.045, 0.45 + i * 0.015, 0.35 + i * 0.01]], 2.6, 14), joint));
  if (light || far) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) add(shell, slab(0.2, 0.034, 0.05, 0.012), i % 2 ? iron : dark, s * 0.085, 1.165 + i * 0.042, -0.19 - i * 0.012, 0, s * -0.2, s * 0.5); // a ribbed undersuit instead of a plate
  else shell.add(paint(loft([[1.14, 0.2, 0.12, -0.15], [1.24, 0.29, 0.14, -0.155], [1.34, 0.3, 0.14, -0.17]], 3.4), suit));
  shell.add(paint(loft([[1.27, 0.5, 0.4, -0.01], [1.33, 0.67, 0.53, -0.015], [1.45, 0.76, 0.6, -0.02], [1.57, 0.74, 0.58, -0.01], [1.67, 0.6, 0.5, 0.01], [1.71, 0.44, 0.42, 0.02]], 3, 24), suit));
  shell.add(paint(loft([[1.31, 0.62, 0.58, -0.02], [1.345, 0.69, 0.62, -0.02], [1.365, 0.66, 0.6, -0.02]], 3, 24), dark)); // the lip under the ribs
  shell.add(paint(loft([[1.4, 0.44, 0.1, -0.29], [1.47, 0.58, 0.13, -0.285], [1.57, 0.56, 0.13, -0.265], [1.65, 0.42, 0.1, -0.215]], 3.4), suit));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) block(shell, joint, 0.022, 0.085, 0.04, s * (0.2 + i * 0.04), 1.385 + i * 0.006, -0.325 + i * 0.012, 0, 0, s * 0.35);
  if (kind === 'bulwark') shell.add(paint(loft([[1.14, 0.3, 0.14, -0.155], [1.25, 0.36, 0.15, -0.165], [1.37, 0.34, 0.14, -0.185]], 3), mat(0x3a3030, { rough: 0.95, metal: 0 })));
  for (const s of [-1, 1]) { shell.add(paint(tube([new T.Vector3(s * 0.3, 1.64, -0.21), new T.Vector3(s * 0.335, 1.52, -0.285), new T.Vector3(s * 0.26, 1.42, -0.325), new T.Vector3(0, 1.385, -0.335)], 0.011, false, 12), dark)); }
  // Collar: taller at the back, so the helmet sits down inside it.
  shell.add(paint(tube(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return new T.Vector3(Math.cos(a) * 0.225, 1.715 + Math.sin(a) * 0.045, Math.sin(a) * 0.215 + 0.01); }), 0.045, true, 32), suit)); disc(shell, joint, 0.2, 0.06, 0, 1.69, 0.01, 0);
  // His badge: an egg between two wings of bacon, medium rare. The Techmarine has fried his onto a pipe valve.
  if (tech) {
    disc(shell, steel, 0.145, 0.07, 0, 1.52, -0.36); disc(shell, iron, 0.115, 0.08, 0, 1.52, -0.365); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; bolt(shell, Math.cos(a) * 0.13, 1.52 + Math.sin(a) * 0.13, -0.4, 0.014); } egg(shell, 0, 1.52, -0.415, 0.46);
    for (const s of [-1, 1]) { shell.add(paint(tube([new T.Vector3(s * 0.1, 1.6, -0.36), new T.Vector3(s * 0.2, 1.68, -0.34), new T.Vector3(s * 0.27, 1.74, -0.16)], 0.034, false, 12), joint)); if (s < 0) shell.add(paint(tube([new T.Vector3(-0.1, 1.44, -0.36), new T.Vector3(-0.22, 1.35, -0.4), new T.Vector3(-0.36, 1.3, -0.24)], 0.034, false, 12), joint)); }
    const at = [new T.Vector3(0.1, 1.44, -0.36), new T.Vector3(0.24, 1.38, -0.42), new T.Vector3(0.34, 1.26, -0.34), new T.Vector3(0.34, 1.14, -0.2)], path = new T.CatmullRomCurve3(at); shell.add(paint(tube(at, 0.034, false, 16), yolk)); for (let i = 1; i < 7; i++) { const c = path.getPoint(i / 7), n = path.getTangent(i / 7), r = add(shell, drum, ink, c.x, c.y, c.z); r.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n); r.scale.set(0.074, 0.03, 0.074); }
  } else egg(shell, 0, 1.51, -0.355, 0.54, 0, 0.08);
  if (!tech) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 3 - (i > 2 ? 1 : 0); j++) block(shell, gold, 0.078, 0.034, 0.024, s * (0.105 + j * 0.07), 1.565 - i * 0.041 + j * (0.03 - i * 0.008) + (j % 2) * 0.007, -0.35 + j * 0.01, 0.05, s * -0.1, s * (0.35 - i * 0.1));

  // Shoulders. The part everyone remembers.
  for (const s of [-1, 1]) {
    const pad = new T.Group(); pad.add(paint(dome(s), tech ? white : suit)); if (far) { const drape = new T.Group(); drape.add(paint(dome(s), wool)); drape.scale.set(1.12, 1.28, 1.13); drape.position.set(s * 0.004, -0.02, 0); pad.add(drape); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.6; add(pad, slab(0.13, 0.11 + (i % 3) * 0.03, 0.025, 0.01), i % 2 ? wool : shade2, s * (Math.cos(a) * 0.225 + 0.005), -0.29, Math.sin(a) * 0.285, 0, s * (Math.PI / 2 - a), 0); } } else for (const r of rims(s)) { pad.add(paint(tube(r, big ? 0.04 : tech ? 0.032 : 0.024), tech ? steel : gold)); if (light || tech) for (let i = 2; i < r.length - 1; i += 4) bolt(pad, r[i].x * 1.03, r[i].y, r[i].z * 1.04, 0.017); }
    if (kind === 'bulwark') { const over = new T.Group(); over.add(paint(tube(rims(s)[0], 0.03), gold)); over.position.set(s * 0.075, 0.012, 0); over.scale.set(1, 1.0, 1.03); pad.add(over); } // his are layered twice
    if (far) { /* under the cloth */ } else if (s < 0) { egg(pad, s * 0.17, -0.03, -0.2, 0.6, 0.75); egg(pad, s * 0.17, -0.03, 0.2, 0.6, Math.PI - 0.75); }
    else for (const f of [-1, 1]) for (let i = 0; i < 2; i++) block(pad, tech ? ink : white, 0.03, 0.17, 0.02, s * (0.13 + i * 0.045), -0.03, f * (0.23 - i * 0.03), 0, f * s * 0.7);
    pad.position.set(s * 0.455, 1.6, 0); pad.rotation.z = s * -0.09; pad.scale.setScalar(pads); shell.add(pad);
  }

  // ---- back. This is the side you look at for the whole game.
  add(shell, slab(0.5, 0.36, 0.1, 0.04), dark, 0, 1.45, 0.28);
  // The Heavy sinks into a hood of armour, and wears a spare chest over his chest. The first hit takes it off.
  const plate = new T.Group();
  if (big) {
    shell.add(paint(tube([new T.Vector3(-0.27, 1.66, -0.2), new T.Vector3(-0.31, 1.82, -0.04), new T.Vector3(-0.23, 2.02, 0.12), new T.Vector3(0, 2.1, 0.16), new T.Vector3(0.23, 2.02, 0.12), new T.Vector3(0.31, 1.82, -0.04), new T.Vector3(0.27, 1.66, -0.2)], 0.075, false, 30), suit)); add(shell, slab(0.5, 0.42, 0.1, 0.05), suit, 0, 1.86, 0.27);
    plate.add(paint(loft([[1.24, 0.42, 0.16, -0.31], [1.36, 0.6, 0.2, -0.33], [1.52, 0.68, 0.2, -0.32], [1.64, 0.54, 0.16, -0.27]], 3.4, 22), suit), paint(loft([[1.225, 0.42, 0.2, -0.31], [1.26, 0.48, 0.21, -0.315]], 3.4, 22), gold), paint(loft([[1.63, 0.56, 0.18, -0.27], [1.66, 0.54, 0.17, -0.26]], 3.4, 22), gold)); egg(plate, 0, 1.47, -0.435, 0.95); for (const s of [-1, 1]) { bolt(plate, s * 0.26, 1.58, -0.375, 0.022); bolt(plate, s * 0.23, 1.33, -0.41, 0.022); add(plate, slab(0.16, 0.3, 0.05, 0.025), suit, s * 0.2, 1.0, -0.27, -0.12, s * -0.25); add(plate, slab(0.17, 0.035, 0.06, 0.012), gold, s * 0.2, 0.86, -0.253, -0.12, s * -0.25); }
  }
  if (far) { // three things that go splash, on a strap
    shell.add(paint(tube([new T.Vector3(-0.3, 1.68, -0.17), new T.Vector3(-0.2, 1.6, -0.335), new T.Vector3(0, 1.48, -0.38), new T.Vector3(0.22, 1.36, -0.36), new T.Vector3(0.36, 1.28, -0.2)], 0.028, false, 16), leather));
    for (const [x, y, z] of [[-0.02, 1.5, -0.42], [0.1, 1.43, -0.42], [0.22, 1.37, -0.4]]) { add(shell, drum, iron, x, y, z, 0, 0, -0.55).scale.set(0.1, 0.17, 0.1); add(shell, drum, joint, x, y, z, 0, 0, -0.55).scale.set(0.106, 0.03, 0.106); add(shell, drum, steel, x + 0.053, y + 0.087, z, 0, 0, -0.55).scale.set(0.055, 0.04, 0.055); add(shell, new T.TorusGeometry(0.03, 0.007, 5, 10), steel, x + 0.09, y + 0.1, z - 0.02); }
    // The scarf: too much cloth, wound round a neck he hasn't got.
    for (const [y, r, m, k] of [[1.67, 0.34, wool, 0.3], [1.72, 0.3, shade2, 1.7], [1.765, 0.26, wool, 3.1]] as const) shell.add(paint(tube(Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return new T.Vector3(Math.cos(a) * r, y + Math.sin(a) * 0.05 + Math.sin(a * 3 + k) * 0.014, Math.sin(a) * r * 0.92 + 0.01); }), 0.06, true, 34), m));
    add(shell, slab(0.3, 0.2, 0.06, 0.03), wool, 0, 1.66, -0.29, 0.35, 0, 0.1);
    shell.add(paint(loft([[1.5, 0.72, 0.36, 0.42], [1.72, 0.7, 0.42, 0.38], [1.84, 0.56, 0.42, 0.28], [1.9, 0.36, 0.3, 0.2]], 3, 20), wool)); // and the hood, down
  }
  if (light) { // everything a scout might need, all of it strapped on
    shell.add(paint(tube([new T.Vector3(0.3, 1.68, -0.17), new T.Vector3(0.2, 1.6, -0.335), new T.Vector3(0, 1.47, -0.375), new T.Vector3(-0.22, 1.36, -0.36), new T.Vector3(-0.36, 1.28, -0.2)], 0.028, false, 16), leather));
    for (const [x, y, z] of [[0.14, 1.555, -0.38], [0.04, 1.49, -0.4], [-0.06, 1.44, -0.4]]) { add(shell, drum, iron, x, y - 0.03, z, 0, 0, 0.5).scale.set(0.065, 0.12, 0.065); add(shell, drum, hot, x + 0.03, y + 0.035, z, 0, 0, 0.5).scale.set(0.045, 0.03, 0.045); } add(shell, slab(0.12, 0.12, 0.07, 0.02), leather, -0.22, 1.38, -0.375, 0, 0.35, 0.4);
  }
  if (light) {
    // A flat pack, a winch, and one very optimistic hook.
    shell.add(paint(loft([[1.2, 0.36, 0.16, 0.36], [1.3, 0.48, 0.2, 0.37], [1.62, 0.46, 0.2, 0.37], [1.72, 0.32, 0.14, 0.35]], 3.6), suit)); add(shell, drum, iron, 0, 1.4, 0.52, 0, 0, Math.PI / 2).scale.set(0.24, 0.3, 0.24); for (let i = 0; i < 5; i++) add(shell, drum, cream, (i - 2) * 0.045, 1.4, 0.52, 0, 0, Math.PI / 2).scale.set(0.27, 0.04, 0.27); for (const s of [-1, 1]) { disc(shell, gold, 0.16, 0.035, s * 0.16, 1.4, 0.52, 0, Math.PI / 2); add(shell, slab(0.09, 0.3, 0.12, 0.03), leather, s * 0.27, 1.45, 0.4); }
    add(shell, drum, steel, 0, 1.74, 0.5).scale.set(0.05, 0.36, 0.05); for (const s of [-1, 0, 1]) shell.add(paint(tube([new T.Vector3(0, 1.88, 0.5), new T.Vector3(s * 0.1, 1.97, 0.5 + (s ? 0 : 0.1)), new T.Vector3(s * 0.17, 1.92, 0.5 + (s ? 0 : 0.17)), new T.Vector3(s * 0.16, 1.82, 0.5 + (s ? 0 : 0.16))], 0.022, false, 8), gold));
  } else if (big) {
    shell.add(paint(loft([[1.16, 0.4, 0.2, 0.42], [1.28, 0.6, 0.34, 0.46], [1.75, 0.64, 0.38, 0.47], [2.0, 0.5, 0.28, 0.42]], 3.6, 20), suit)); add(shell, slab(0.46, 0.09, 0.2, 0.03), suit, 0, 2.1, 0.4); for (const s of [-1, 1]) add(shell, slab(0.06, 0.16, 0.22, 0.02), dark, s * 0.2, 2.08, 0.4);
    disc(shell, iron, 0.17, 0.05, 0, 1.52, 0.66); disc(shell, joint, 0.14, 0.06, 0, 1.52, 0.665); for (let i = 0; i < 3; i++) add(shell, slab(0.26, 0.035, 0.03, 0.01), steel, 0, 1.52, 0.7, 0, 0, (i * Math.PI) / 3);
    for (const s of [-1, 1]) { shell.add(part(ball, suit, s * 0.5, 1.95, 0.36, 0.34, 0.36, 0.38)); add(shell, drum, joint, s * 0.36, 1.95, 0.36, 0, 0, Math.PI / 2).scale.set(0.28, 0.1, 0.28); shell.add(paint(tube([new T.Vector3(s * 0.3, 1.3, 0.5), new T.Vector3(s * 0.52, 1.08, 0.42), new T.Vector3(s * 0.5, 1.0, 0.1), new T.Vector3(s * 0.34, 1.06, -0.12)], 0.045, false, 14), joint)); }
  } else if (kind === 'assault') {
    // Two rocket engines and a radiator, with him attached.
    shell.add(paint(loft([[1.12, 0.22, 0.16, 0.42], [1.22, 0.32, 0.24, 0.42], [1.72, 0.34, 0.26, 0.42], [1.86, 0.28, 0.2, 0.42]], 3.6), suit));
    add(shell, slab(0.76, 0.2, 0.22, 0.03), iron, 0, 1.87, 0.4); for (let i = 0; i < 9; i++) for (const f of [-1, 1]) block(shell, joint, 0.045, 0.17, 0.03, (i - 4) * 0.078, 1.87, 0.4 + f * 0.11); add(shell, slab(0.8, 0.05, 0.26, 0.02), suit, 0, 1.985, 0.4);
    for (const s of [-1, 1]) {
      const jet = new T.Group(); jet.add(paint(loft([[-0.46, 0.2, 0.2], [-0.36, 0.3, 0.3], [-0.12, 0.35, 0.35], [0.2, 0.35, 0.35], [0.33, 0.27, 0.27]], 2.2, 18), suit), paint(loft([[-0.02, 0.365, 0.365], [0.05, 0.365, 0.365]], 2.2, 18), gold), paint(loft([[-0.7, 0.31, 0.31], [-0.62, 0.29, 0.29], [-0.46, 0.18, 0.18]], 2, 16), steel), paint(loft([[-0.73, 0.27, 0.27], [-0.69, 0.27, 0.27]], 2, 14), hot));
      for (let i = 0; i < 3; i++) block(jet, joint, 0.2, 0.028, 0.03, 0, 0.13 - i * 0.055, 0.17); bolt(jet, 0.1, -0.2, 0.15); bolt(jet, -0.1, -0.2, 0.15);
      jet.position.set(s * 0.25, 1.62, 0.55); jet.rotation.set(0.1, 0, s * 0.1); shell.add(jet);
      const wing = add(shell, slab(0.3, 0.2, 0.035, 0.015), suit, s * 0.52, 1.52, 0.56, 0, 0, s * -0.4); wing.name = 'wing'; add(shell, slab(0.3, 0.04, 0.045, 0.012), gold, s * 0.56, 1.61, 0.56, 0, 0, s * -0.4);
    }
    egg(shell, 0, 1.55, 0.565, 0.55, Math.PI);
  } else {
    // Reactor pack: a deep block, and an exhaust on each side like two very serious ears.
    shell.add(paint(loft([[1.18, 0.3, 0.16, 0.4], [1.27, 0.44, 0.25, 0.42], [1.62, 0.5, 0.29, 0.43], [1.78, 0.42, 0.24, 0.41], [1.83, 0.3, 0.16, 0.39]], 3.6, 20), suit));
    shell.add(paint(loft([[1.28, 0.26, 0.06, 0.56], [1.38, 0.3, 0.07, 0.565], [1.55, 0.26, 0.06, 0.57]], 4), dark));
    for (let i = 0; i < 4; i++) block(shell, joint, 0.2, 0.022, 0.03, 0, 1.33 + i * 0.05, 0.6); disc(shell, iron, 0.07, 0.05, 0, 1.68, 0.565); disc(shell, lamp, 0.045, 0.06, 0, 1.68, 0.57);
    add(shell, slab(0.62, 0.12, 0.16, 0.04), dark, 0, 1.74, 0.42);
    for (const s of far ? [] : [-1, 1]) {
      const pod = new T.Group(); pod.add(paint(loft([[-0.13, 0.17, 0.17], [-0.07, 0.25, 0.25], [0.05, 0.26, 0.26], [0.1, 0.2, 0.2]], 2, 18), suit), paint(loft([[0.09, 0.215, 0.215], [0.13, 0.215, 0.215]], 2, 18), gold), paint(loft([[0.125, 0.15, 0.15], [0.137, 0.15, 0.15]], 2, 14), joint)); block(pod, iron, 0.17, 0.02, 0.025, 0, 0.14, 0); block(pod, iron, 0.025, 0.02, 0.17, 0, 0.14, 0);
      pod.position.set(s * 0.36, 1.76, 0.44); pod.rotation.set(0.9, 0, s * -0.75, 'ZXY'); if (!tech) shell.add(pod);
      add(shell, slab(0.1, 0.34, 0.18, 0.03), dark, s * 0.255, 1.44, 0.43); bolt(shell, s * 0.18, 1.6, 0.575); bolt(shell, s * 0.18, 1.28, 0.55);
      shell.add(paint(tube([new T.Vector3(s * 0.2, 1.24, 0.42), new T.Vector3(s * 0.33, 1.2, 0.33), new T.Vector3(s * 0.3, 1.28, 0.2)], 0.028, false, 10), joint));
    }
  }
  torso.add(fuse(shell)); body.add(fuse(hips)); if (big) fuse(plate); torso.add(plate);

  // ---- helmet and the face it hides. Built bigger, then shrunk to fit the collar.
  const head = new T.Group();
  helmet.add(paint(loft([[-0.22, 0.34, 0.4, 0.0], [-0.12, 0.45, 0.5, 0.02], [0.04, 0.5, 0.54, 0.03], [0.16, 0.46, 0.5, 0.04], [0.25, 0.32, 0.36, 0.05], [0.29, 0.14, 0.18, 0.06]], 2.3, 20), suit));
  if (far) { add(helmet, slab(0.2, 0.1, 0.46, 0.03), yolk, 0, 0.265, 0.045); add(helmet, slab(0.2, 0.16, 0.07, 0.02), yolk, 0, 0.18, -0.215, -0.42); }
  if (tech) { add(helmet, slab(0.06, 0.14, 0.06, 0.02), iron, -0.17, 0.33, 0.02); add(helmet, drum, steel, -0.17, 0.44, -0.03, Math.PI / 2).scale.set(0.25, 0.12, 0.25); add(helmet, drum, screen, -0.17, 0.44, -0.09, Math.PI / 2).scale.set(0.18, 0.03, 0.18); block(helmet, iron, 0.17, 0.014, 0.02, -0.17, 0.44, -0.108); block(helmet, iron, 0.014, 0.17, 0.02, -0.17, 0.44, -0.108); add(helmet, drum, iron, -0.33, 0.46, -0.04, Math.PI / 2).scale.set(0.09, 0.14, 0.09); }
  add(helmet, slab(0.13, 0.06, 0.44, 0.02), far ? yolk : dark, 0, 0.275, 0.05); add(helmet, slab(0.13, 0.12, 0.06, 0.02), suit, 0, 0.2, -0.2, -0.5);
  if (kind === 'bulwark') { // a knight's faceplate, all bars
    helmet.add(paint(loft([[-0.25, 0.22, 0.12, -0.2], [-0.12, 0.34, 0.16, -0.2], [0.02, 0.36, 0.14, -0.195]], 3), suit)); for (let i = 0; i < 5; i++) block(helmet, ink, 0.022, 0.17, 0.03, (i - 2) * 0.052, -0.11, -0.275 + Math.abs(i - 2) * 0.006);
  } else {
    helmet.add(paint(loft([[-0.25, 0.2, 0.14, -0.22], [-0.15, 0.27, 0.18, -0.23], [-0.04, 0.2, 0.13, -0.22]], 3), far ? iron : tech ? steel : suit)); for (let i = 0; i < 3; i++) block(helmet, ink, 0.024, 0.12, 0.03, (i - 1) * 0.055, -0.15, -0.32);
    for (const s of [-1, 1]) { disc(helmet, iron, 0.055, 0.09, s * 0.15, -0.19, -0.22, Math.PI / 2, s * 0.5); disc(helmet, joint, 0.035, 0.1, s * 0.152, -0.19, -0.223, Math.PI / 2, s * 0.5); }
  }
  for (const s of [-1, 1]) {
    block(helmet, ink, 0.17, 0.09, 0.06, s * 0.105, 0.035, -0.225, 0, s * -0.3, s * 0.22); add(helmet, slab(0.13, 0.04, 0.05, 0.012), eye, s * 0.105, 0.035, -0.25, 0, s * -0.3, s * 0.26); add(helmet, slab(0.22, 0.05, 0.09, 0.02), suit, s * 0.11, 0.105, -0.235, 0, s * -0.3, s * 0.3); // permanently cross
    disc(helmet, dark, 0.085, 0.07, s * 0.245, -0.02, 0.05, 0, Math.PI / 2); disc(helmet, steel, 0.05, 0.08, s * 0.25, -0.02, 0.05, 0, Math.PI / 2);
  }
  if (light) { add(helmet, slab(0.15, 0.14, 0.3, 0.03), iron, -0.1, 0.34, -0.03); add(helmet, slab(0.2, 0.09, 0.18, 0.02), joint, 0.08, 0.33, 0.02); add(helmet, drum, joint, -0.11, 0.35, -0.2, Math.PI / 2).scale.set(0.15, 0.08, 0.15); disc(helmet, lamp, 0.055, 0.03, -0.11, 0.35, -0.24); helmet.add(paint(tube([new T.Vector3(-0.17, 0.33, 0.08), new T.Vector3(-0.3, 0.2, 0.12), new T.Vector3(-0.27, 0.02, 0.06)], 0.018, false, 8), joint)); }
  head.add(part(ball, skin, 0, 0, -0.04, 0.44, 0.48, 0.46));
  for (const s of [-1, 1]) {
    head.add(part(ball, white, s * 0.08, 0.035, -0.238, 0.108, 0.1, 0.09), part(ball, mat(0x3f6fa8, { rough: 0.1, soft: 0, wear: 0, dirt: 0 }), s * 0.074, 0.033, -0.264, 0.056, 0.058, 0.045), part(ball, ink, s * 0.073, 0.033, -0.275, 0.03, 0.032, 0.03), part(ball, skin, s * 0.08, 0.075, -0.225, 0.135, 0.075, 0.11), part(ball, skin, s * 0.082, -0.008, -0.225, 0.125, 0.045, 0.09), part(ball, skin, s * 0.075, 0.115, -0.225, 0.15, 0.05, 0.08), part(ball, skin, s * 0.215, 0.015, -0.01, 0.05, 0.14, 0.09), part(ball, skin, s * 0.225, -0.05, -0.015, 0.045, 0.06, 0.05), part(ball, skin, s * 0.12, -0.03, -0.19, 0.12, 0.08, 0.1), part(ball, skin, s * 0.13, -0.15, -0.09, 0.14, 0.12, 0.2));
    add(head, slab(0.15, 0.045, 0.05, 0.015), ink, s * 0.09, 0.125, -0.27, 0, 0, s * 0.42);
    if (kind === 'tactical') add(head, slab(0.12, 0.05, 0.05, 0.02), ink, s * 0.055, -0.075, -0.275, 0, 0, s * -0.2); // the moustache was under there all along
  }
  add(head, slab(0.1, 0.02, 0.03, 0.008), ink, 0, -0.135, -0.25);
  const blush = mat(0xcf8066, { soft: 0.7, rough: 0.42 }); head.add(part(ball, skin, 0, 0.035, -0.25, 0.05, 0.14, 0.07), part(ball, blush, 0, -0.03, -0.285, 0.075, 0.07, 0.085), part(ball, blush, 0.034, -0.04, -0.26, 0.05, 0.045, 0.06), part(ball, blush, -0.034, -0.04, -0.26, 0.05, 0.045, 0.06), part(ball, skin, 0, -0.19, -0.15, 0.26, 0.14, 0.2), part(ball, blush, 0, -0.155, -0.245, 0.09, 0.03, 0.04)); // nose, chin, lip
  for (const s of [-1, 1]) head.add(part(ball, blush, s * 0.13, -0.045, -0.2, 0.1, 0.08, 0.08), part(ball, blush, s * 0.235, 0, -0.03, 0.05, 0.08, 0.05));
  if (kind === 'tactical') for (const s of [-1, 0, 1]) add(head, slab(0.025, 0.17, 0.025, 0.01), ink, s * 0.05, 0.28, 0.02, 0.35, 0, s * -0.45); // three hairs. He is proud of them.
  else if (kind === 'assault') for (let i = 0; i < 6; i++) add(head, slab(0.05, 0.17, 0.12, 0.02), red, 0, 0.23 - Math.max(0, i - 2) * 0.05, -0.16 + i * 0.075, -0.6 + i * 0.32); // a mohawk, squashed by the helmet
  else if (light) { head.add(paint(loft([[0.1, 0.45, 0.47, -0.04], [0.18, 0.39, 0.41, -0.04]], 2, 20), red)); for (const s of [-1, 1]) add(head, slab(0.07, 0.2, 0.03, 0.01), red, 0.05 * s, 0.08, 0.22, 0.4, 0, s * 0.3); add(head, slab(0.15, 0.13, 0.05, 0.03), ink, 0.09, 0.04, -0.285); for (const s of [-1, 1]) add(head, slab(0.1, 0.025, 0.03, 0.008), ink, s * 0.14, -0.05, -0.225, 0, s * -0.5); } // headband, eyepatch, war paint
  else if (big) { add(head, slab(0.3, 0.07, 0.07, 0.02), ink, 0, 0.13, -0.27); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(head, slab(0.075, 0.09 + i * 0.035, 0.07, 0.025), ink, s * (0.035 + i * 0.05), -0.09 - i * 0.03, -0.275 + i * 0.02, 0, 0, s * 0.25); head.add(part(ball, skin, 0, -0.23, -0.08, 0.42, 0.18, 0.36)); } // one eyebrow, one walrus, two chins
  else if (far) { // half man, half hedge
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / 22) * 0.22, m = [mat(0x4c8a2f), mat(0x6fae3a), mat(0x35661f)][i % 3]; const l = add(head, ball, m, Math.cos(a) * r, 0.24 - r * r * 1.9, Math.sin(a) * r - 0.02, Math.sin(a) * 0.9, a, Math.cos(a) * -0.9); l.scale.set(0.15, 0.06, 0.1); } add(head, drum, leather, 0.06, 0.33, 0, 0.2, 0, -0.4).scale.set(0.025, 0.2, 0.025); add(head, slab(0.1, 0.02, 0.06, 0.01), mat(0x6fae3a), 0.13, 0.42, 0, 0, 0, 0.5);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) add(head, slab(0.13, 0.032, 0.05, 0.01), i ? shade2 : wool, s * 0.15, -0.05 - i * 0.055, -0.2 + i * 0.012, 0, s * -0.55, s * 0.35);
  } else if (tech) { // bald, except where it caught fire. Reading glasses for the small screws
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { const q = add(head, ball, white, s * (0.24 + (i % 2) * 0.05), 0.0 + i * 0.045, 0.03 + (i % 3) * 0.05, 0, 0, s * (0.9 - i * 0.2)); q.scale.set(0.16, 0.07, 0.09); } add(head, new T.TorusGeometry(0.07, 0.012, 6, 16), gold, s * 0.085, 0.03, -0.31); block(head, gold, 0.014, 0.014, 0.28, s * 0.185, 0.045, -0.17); add(head, ball, white, s * 0.055, -0.095, -0.28, 0, 0, s * -0.35).scale.set(0.13, 0.05, 0.06); } block(head, gold, 0.03, 0.012, 0.012, 0, 0.04, -0.315); add(head, slab(0.12, 0.05, 0.03, 0.01), ink, -0.1, 0.18, -0.19, -0.6, 0, 0.3); add(head, drum, hot, 0.25, 0.09, -0.12, 1.4, 0, 0).scale.set(0.03, 0.22, 0.03);
  } else { for (let i = 0; i < 11; i++) { const a = (i / 10) * Math.PI; head.add(part(ball, cream, Math.cos(a) * 0.215, 0.1, -0.02 + Math.sin(a) * 0.2, 0.11, 0.16, 0.11)); } for (let i = 0; i < 5; i++) head.add(part(ball, cream, (i - 2) * 0.07, -0.2 - (2 - Math.abs(i - 2)) * 0.04, -0.2, 0.11, 0.16, 0.12)); } // a monk's haircut and a big beard
  const mug = new T.Group(); mug.add(...head.children); head.add(fuse(mug), fuse(helmet)); head.scale.setScalar(0.76); head.position.y = 1.83; torso.add(head);

  // ---- what is underneath: a barrel of a man on thin legs
  const bare = new T.Group(), pants = new T.Group(), censor = new T.Group();
  bare.add(paint(loft([[1.02, 0.5, 0.36, 0], [1.14, 0.58, 0.5, -0.05], [1.24, 0.56, 0.48, -0.05], [1.38, 0.6, 0.38, -0.01], [1.52, 0.66, 0.36, 0], [1.62, 0.5, 0.28, 0.01], [1.68, 0.22, 0.2, 0.01], [1.74, 0.2, 0.2, 0]], 2.4, 20), skin));
  for (const s of [-1, 1]) bare.add(part(ball, skin, s * 0.15, 1.46, -0.13, 0.3, 0.22, 0.17), part(ball, skin, s * 0.31, 1.55, 0, 0.24, 0.24, 0.27), part(ball, skin, s * 0.16, 1.45, 0.12, 0.28, 0.34, 0.16), part(ball, mat(0xc9805a), s * 0.17, 1.44, -0.212, 0.04, 0.04, 0.02)); // chest, shoulders, back
  bare.add(part(ball, mat(0xc9805a), 0, 1.15, -0.3, 0.05, 0.06, 0.03)); add(bare, slab(0.2, 0.05, 0.03, 0.012), ink, 0, 1.42, -0.205); add(bare, slab(0.12, 0.05, 0.03, 0.012), ink, 0, 1.36, -0.21); // chest hair, also proud
  const boxers = (m: T.Material, band: T.Material, wide = 1) => { pants.add(paint(loft([[0.84, 0.6 * wide, 0.42], [0.96, 0.6 * wide, 0.46], [1.08, 0.58, 0.48, -0.02]], 3, 20), m), paint(loft([[1.07, 0.6, 0.5, -0.02], [1.12, 0.6, 0.5, -0.02]], 3, 20), band)); };
  if (kind === 'tactical') { boxers(white, mat(C.gum)); for (const f of [-1, 1]) for (const [x, y] of [[-0.19, 1.02], [0, 0.95], [0.19, 1.02], [-0.11, 0.88], [0.11, 0.88]]) pants.add(part(ball, mat(C.gum), x, y, f * 0.225 - 0.005, 0.085, 0.085, 0.04)); }
  else if (kind === 'assault') { boxers(ink, hot); const flame = new T.ConeGeometry(0.5, 1, 5); for (const f of [-1, 1]) for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.094, h = i % 2 ? 0.2 : 0.13; const a = part(flame, hot, x, 0.84 + h / 2, f * 0.215, 0.1, h, 0.05), b = part(flame, yolk, x, 0.84 + h / 3, f * 0.232, 0.055, h * 0.6, 0.04); pants.add(a, b); } } // flames, because of course
  else if (light) { boxers(mat(0xe0a24a, { rough: 0.9, metal: 0 }), ink, 0.96); for (let i = 0; i < 30; i++) { const a = i * 2.4, y = 0.86 + ((i * 7) % 10) * 0.021, s = 0.045 + (i % 3) * 0.012; pants.add(part(ball, ink, Math.cos(a) * 0.285, y, Math.sin(a) * 0.215, s * 1.3, s, s * 1.2)); } } // leopard. Nobody was meant to see these
  else if (big) { boxers(white, red, 1.12); for (const f of [-1, 1]) for (const [x, y] of [[-0.2, 1.0], [0, 0.93], [0.2, 1.0]]) { for (const s of [-1, 1]) pants.add(part(ball, red, x + s * 0.024, y + 0.02, f * 0.228 - 0.005, 0.066, 0.066, 0.04)); add(pants, slab(0.066, 0.066, 0.03, 0.01), red, x, y - 0.005, f * 0.232 - 0.005, 0, 0, Math.PI / 4); } } // little hearts
  else if (far) { boxers(mat(0x6d7d3c, { rough: 0.9, metal: 0 }), ink); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.87 + ((i * 7) % 10) * 0.02; pants.add(part(ball, [mat(0x39451f), mat(0xc9b277), mat(0x5b3f24)][i % 3], Math.cos(a) * 0.285, y, Math.sin(a) * 0.215, 0.12, 0.05, 0.08)); } } // so nobody can see his pants
  else if (tech) { boxers(yolk, iron); for (const f of [-1, 1]) for (let i = 0; i < 5; i++) add(pants, slab(0.055, 0.24, 0.03, 0.01), ink, (i - 2) * 0.115, 0.95, f * 0.225 - 0.003, 0, 0, 0.5); } // keep clear, moving parts
  else { boxers(mat(C.gum), white, 1.16); for (const y of [0.85, 0.94, 1.03]) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; pants.add(part(ball, white, Math.cos(a) * 0.35, y, Math.sin(a) * 0.235, 0.12, 0.045, 0.09)); } add(pants, slab(0.12, 0.07, 0.04, 0.015), white, -0.05, 1.09, -0.285, 0, 0, 0.4); add(pants, slab(0.12, 0.07, 0.04, 0.015), white, 0.05, 1.09, -0.285, 0, 0, -0.4); } // grandma's bloomers, with a bow
  // The bar goes all the way round, so no camera angle beats it.
  const label = document.createElement('canvas'); label.width = 512; label.height = 160; const pen = label.getContext('2d')!; pen.fillStyle = '#0c080e'; pen.fillRect(0, 0, 512, 160); pen.fillStyle = '#fff'; pen.font = '900 92px "Arial Black", Impact, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText('CENSORED', 256, 86, 470);
  const sticker = new T.CanvasTexture(label); sticker.colorSpace = T.SRGBColorSpace; const black = new T.MeshBasicMaterial({ color: 0x0c080e }), printed = new T.MeshBasicMaterial({ map: sticker });
  const bar = new T.Mesh(box, [black, black, black, black, printed, printed]); bar.scale.set(1.06, 0.36, 0.6); censor.add(bar); censor.position.y = 0.96;
  torso.add(fuse(bare)); body.add(fuse(pants), censor);

  // ---- limbs. Each carries its armoured and bare version, one shown at a time.
  type Build = (g: T.Group) => void;
  const pair = (g: T.Group, clad: Build, nude: Build) => { for (const build of [clad, nude]) { const v = new T.Group(); build(v); g.add(fuse(v)); } return g; };
  const thigh: Build = (g) => { g.add(paint(loft([[-0.42, 0.22, 0.23], [0.02, 0.24, 0.25]], 2.4, 14), joint), paint(loft([[-0.4, 0.28, 0.31], [-0.3, 0.33, 0.35], [-0.12, 0.345, 0.37], [-0.02, 0.29, 0.32]], 2.7), suit), paint(tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return new T.Vector3(Math.cos(a) * 0.15, -0.385 + Math.sin(a) * 0.07, -0.07 - Math.sin(a) * 0.115); }), 0.028, false, 14), suit)); block(g, dark, 0.02, 0.12, 0.12, 0.155, -0.2, 0); block(g, dark, 0.02, 0.12, 0.12, -0.155, -0.2, 0); if (far || tech) g.add(paint(loft([[-0.29, 0.355, 0.375, 0], [-0.23, 0.355, 0.375, 0]], 2.7), leather)); if (light || far) for (const s of [-1, 1]) { add(g, slab(0.09, 0.2, 0.2, 0.025), leather, s * 0.17, -0.12, -0.01); add(g, slab(0.1, 0.06, 0.21, 0.015), mat(0x5b2a1a), s * 0.172, -0.045, -0.01); add(g, slab(0.03, 0.05, 0.05, 0.01), gold, s * 0.222, -0.1, -0.05); } };
  const shin: Build = (g) => {
    g.add(part(ball, joint, 0, 0, 0.02, 0.23, 0.24, 0.24), part(ball, suit, 0, -0.01, -0.1, 0.27, 0.27, 0.2));
    g.add(paint(loft([[-0.03, 0.27, 0.26, 0.03], [-0.14, 0.32, 0.33, 0.02], [-0.3, 0.355, 0.39, 0.03], [-0.45, 0.375, 0.42, 0.02], [-0.485, 0.35, 0.39, 0.02]], 2.8), suit), paint(loft([[-0.53, 0.26, 0.3, 0], [-0.47, 0.28, 0.32, 0.01]], 2.8, 14), joint));
    g.add(paint(loft([[-0.62, 0.29, 0.5, -0.07], [-0.585, 0.3, 0.52, -0.07], [-0.52, 0.27, 0.42, -0.05], [-0.46, 0.22, 0.26, -0.02]], 2.5), suit), paint(loft([[-0.625, 0.31, 0.54, -0.07], [-0.6, 0.31, 0.54, -0.07]], 2.5), joint)); add(g, slab(0.31, 0.05, 0.12, 0.02), dark, 0, -0.5, -0.12, -0.35);
    if (far) block(g, white, 0.06, 0.2, 0.05, 0, -0.01, -0.185); if (tech) { for (let i = 0; i < 7; i++) { const a = 0.15 + (i / 6) * (Math.PI - 0.3); add(g, slab(0.045, 0.05, 0.05, 0.008), steel, Math.cos(a) * 0.155, 0.0 + Math.sin(a) * 0.155, -0.11, 0, 0, a - Math.PI / 2); } g.add(paint(loft([[-0.5, 0.385, 0.43, 0.02], [-0.45, 0.39, 0.435, 0.02]], 2.8), steel)); disc(g, steel, 0.06, 0.03, 0, -0.005, -0.2); }
    if (big) for (const s of [-1, 1]) g.add(part(ball, suit, s * 0.19, -0.36, 0.08, 0.14, 0.26, 0.24)); if (light) { g.add(paint(loft([[-0.25, 0.355, 0.37, 0.025], [-0.19, 0.345, 0.355, 0.022]], 2.8), leather)); for (let i = 0; i < 5; i++) block(g, joint, 0.33, 0.035, 0.05, 0, -0.615, 0.16 - i * 0.1); }
    block(g, iron, 0.13, 0.16, 0.03, 0, -0.3, 0.225); for (let i = 0; i < 3; i++) block(g, joint, 0.11, 0.018, 0.02, 0, -0.26 - i * 0.04, 0.243);
  };
  // Overlapping lumps of muscle. The sculpting step melts them into limbs.
  const flesh = (g: T.Group, ...lumps: [x: number, y: number, z: number, w: number, h: number, d: number][]) => { for (const l of lumps) g.add(part(ball, skin, ...l)); };
  const bareThigh: Build = (g) => flesh(g, [0, -0.04, 0.01, 0.25, 0.3, 0.27], [0, -0.2, -0.025, 0.205, 0.48, 0.2], [0, -0.2, 0.035, 0.19, 0.46, 0.19], [0.03, -0.33, -0.05, 0.1, 0.16, 0.1], [-0.03, -0.33, -0.05, 0.1, 0.16, 0.1], [0, -0.4, 0, 0.14, 0.16, 0.15]);
  const bareShin: Build = (g) => {
    flesh(g, [0, 0, -0.01, 0.14, 0.17, 0.15], [0, 0.0, -0.06, 0.1, 0.11, 0.07], [0, -0.27, 0, 0.11, 0.66, 0.12], [0.02, -0.17, 0.05, 0.13, 0.32, 0.14], [-0.02, -0.19, 0.045, 0.12, 0.3, 0.13], [0, -0.5, 0.01, 0.1, 0.18, 0.115], [0, -0.575, 0.045, 0.11, 0.1, 0.13], [0, -0.565, -0.06, 0.115, 0.1, 0.22], [0, -0.59, -0.13, 0.135, 0.065, 0.19]);
    flesh(g, [-0.042, -0.595, -0.225, 0.052, 0.055, 0.085], [-0.008, -0.6, -0.232, 0.034, 0.045, 0.07], [0.02, -0.6, -0.224, 0.032, 0.043, 0.065], [0.044, -0.6, -0.21, 0.03, 0.04, 0.06], [0.064, -0.6, -0.19, 0.028, 0.038, 0.055]);
  };
  const leg = (s: number) => { const g = new T.Group(), knee = new T.Group(); pair(g, thigh, bareThigh); pair(knee, shin, bareShin); knee.position.y = -KNEE; g.add(knee); g.position.set(s * 0.21, HIP, 0); body.add(g); return { g, knee }; };
  const both = [leg(-1), leg(1)], legs = both.map((l) => l.g), knees = both.map((l) => l.knee);

  // Armoured arms come ready bent at the elbow, so they pump like a runner's and can hold things out in front.
  const BEND = 1.3, FIST = new T.Vector3(0, -0.34 - Math.cos(BEND) * 0.47, -Math.sin(BEND) * 0.47), arm = (g: T.Group, held?: Build, right = false) => {
    const bone = tech && right; g.add(paint(loft([[-0.34, 0.17, 0.18], [0, 0.19, 0.2]], 2.4, 14), joint), paint(loft([[-0.3, 0.2, 0.21], [-0.2, 0.23, 0.24], [0, 0.22, 0.23]], 2.6), suit), part(ball, joint, 0, -0.34, 0, 0.2, 0.2, 0.2), part(ball, suit, 0, -0.35, 0.05, 0.17, 0.17, 0.13));
    const f = new T.Group(); if (bone) { for (const s of [-1, 1]) add(f, drum, steel, s * 0.045, -0.2, 0, 0, 0, s * 0.06).scale.set(0.055, 0.34, 0.055); add(f, drum, hot, 0, -0.19, 0.05).scale.set(0.035, 0.32, 0.035); f.add(part(ball, iron, 0, -0.03, 0, 0.2, 0.17, 0.2), part(ball, iron, 0, -0.36, 0, 0.15, 0.1, 0.15)); }
    else f.add(paint(loft([[-0.36, 0.19, 0.2], [-0.33, 0.24, 0.25], [-0.12, 0.235, 0.245], [-0.03, 0.18, 0.19]], 2.8), suit), paint(loft([[-0.39, 0.15, 0.16], [-0.34, 0.17, 0.18]], 2.6, 12), joint)); if (far && right) for (let i = 0; i < 5; i++) { add(f, drum, red, 0.135, -0.24, (i - 2) * 0.052).scale.set(0.045, 0.11, 0.045); add(f, drum, gold, 0.135, -0.31, (i - 2) * 0.052).scale.set(0.048, 0.035, 0.048); } if ((far || tech) && !right) { add(f, slab(0.03, 0.16, 0.15, 0.012), iron, -0.125, -0.2, 0); add(f, slab(0.02, 0.1, 0.1, 0.006), screen, -0.14, -0.2, 0); }
    add(f, slab(0.15, 0.13, 0.19, 0.035), bone ? steel : suit, 0, -0.43, 0); for (let i = 0; i < 4; i++) add(f, slab(0.12, 0.1, 0.045, 0.018), bone ? iron : dark, 0, -0.51, -0.072 + i * 0.048); if (!bone) { block(f, dark, 0.14, 0.14, 0.02, 0, -0.22, 0.125); bolt(f, 0.12, -0.12, 0); bolt(f, -0.12, -0.12, 0); }
    f.position.y = -0.34; f.rotation.x = BEND; g.add(f); if (held) { const h = new T.Group(); held(h); h.position.copy(FIST); g.add(h); }
  };
  const bareArm: Build = (g) => {
    flesh(g, [0, -0.01, 0, 0.24, 0.28, 0.25], [0, -0.19, 0, 0.15, 0.42, 0.16], [0, -0.19, -0.045, 0.13, 0.25, 0.12], [0, -0.18, 0.05, 0.13, 0.28, 0.11], [0, -0.355, 0.01, 0.12, 0.15, 0.13], [0, -0.44, 0, 0.15, 0.26, 0.15], [0, -0.55, 0, 0.1, 0.26, 0.11], [0, -0.66, 0, 0.075, 0.13, 0.11], [0, -0.7, -0.005, 0.07, 0.12, 0.125], [0, -0.685, -0.065, 0.055, 0.12, 0.055], [-0.005, -0.745, -0.085, 0.04, 0.08, 0.04]);
    for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.031; flesh(g, [0.004, -0.765, z, 0.042, 0.085, 0.034], [-0.012, -0.81 + Math.abs(i - 1.4) * 0.01, z, 0.036, 0.075, 0.031]); }
  };
  // Everything squirts. Handles are at 0,0,0 and barrels point along -z.
  const rifle: Build = (g) => { add(g, slab(0.13, 0.19, 0.62, 0.035), hot, 0, 0.05, -0.18); add(g, slab(0.1, 0.14, 0.24, 0.03), joint, 0, 0.03, 0.2); add(g, slab(0.07, 0.17, 0.09, 0.02), joint, 0, -0.08, 0.02, 0.2); const jug = add(g, drum, lamp, 0, -0.09, -0.24, 0); jug.scale.set(0.15, 0.22, 0.15); add(g, drum, joint, 0, 0.07, -0.58, Math.PI / 2).scale.set(0.09, 0.24, 0.09); add(g, drum, steel, 0, 0.07, -0.7, Math.PI / 2).scale.set(0.12, 0.06, 0.12); add(g, slab(0.06, 0.07, 0.26, 0.02), dark, 0, 0.18, -0.12); for (let i = 0; i < 3; i++) block(g, joint, 0.14, 0.12, 0.02, 0, 0.06, -0.34 - i * 0.05); };
  const pistol: Build = (g) => { add(g, slab(0.12, 0.15, 0.34, 0.035), hot, 0, 0.09, -0.13); add(g, slab(0.07, 0.17, 0.09, 0.02), joint, 0, -0.03, 0.02, 0.2); add(g, drum, lamp, 0, 0.2, -0.05, Math.PI / 2).scale.set(0.12, 0.2, 0.12); add(g, drum, steel, 0, 0.1, -0.33, Math.PI / 2).scale.set(0.09, 0.08, 0.09); };
  // The dreaded squeaky hammer.
  const mallet: Build = (g) => { const h = new T.Group(); add(h, drum, yolk, 0, 0.22, 0).scale.set(0.055, 0.78, 0.055); add(h, drum, joint, 0, -0.02, 0).scale.set(0.07, 0.24, 0.07); const m = (y: T.Material, r: number, l: number, z: number) => add(h, drum, y, 0, 0.68, z, Math.PI / 2).scale.set(r, l, r); m(yolk, 0.24, 0.3, 0); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) m(red, i % 2 ? 0.27 : 0.32, 0.05, s * (0.14 + i * 0.05)); m(red, 0.34, 0.05, s * 0.29); } h.rotation.set(0.35, 0.9, 0.12); g.add(h); };
  /** For the very big bolts. */
  const spanner: Build = (g) => { const h = new T.Group(); add(h, slab(0.09, 0.86, 0.05, 0.02), steel, 0, 0.26, 0); add(h, drum, leather, 0, -0.02, 0).scale.set(0.1, 0.26, 0.1); add(h, drum, steel, 0, 0.72, 0, Math.PI / 2).scale.set(0.24, 0.07, 0.24); for (const s of [-1, 1]) add(h, slab(0.1, 0.22, 0.07, 0.025), steel, s * 0.1, 0.86, 0, 0, 0, s * -0.12); add(h, slab(0.05, 0.36, 0.056, 0.01), red, 0, 0.36, 0); h.rotation.set(0.35, 0.5, 0.12); g.add(h); };
  /** His water rifle, with the plumbing extended. */
  const longGun: Build = (g) => { add(g, slab(0.12, 0.17, 0.56, 0.035), wool, 0, 0.05, -0.16); add(g, slab(0.09, 0.15, 0.34, 0.03), leather, 0, 0.02, 0.26); add(g, slab(0.07, 0.17, 0.09, 0.02), joint, 0, -0.08, 0.02, 0.2); add(g, drum, lamp, 0, -0.1, -0.2).scale.set(0.13, 0.2, 0.13); add(g, drum, joint, 0, 0.07, -0.78, Math.PI / 2).scale.set(0.065, 0.74, 0.065); add(g, drum, hot, 0, 0.07, -1.16, Math.PI / 2).scale.set(0.11, 0.13, 0.11); for (const z of [-0.52, -0.74, -0.96]) add(g, drum, wool, 0, 0.07, z, Math.PI / 2).scale.set(0.085, 0.07, 0.085); add(g, drum, ink, 0, 0.24, -0.14, Math.PI / 2).scale.set(0.09, 0.36, 0.09); for (const z of [-0.35, 0.06]) add(g, drum, z < 0 ? lamp : ink, 0, 0.24, z, Math.PI / 2).scale.set(0.12, 0.09, 0.12); for (const z of [-0.24, -0.04]) block(g, joint, 0.04, 0.1, 0.04, 0, 0.17, z); for (const s of [-1, 1]) add(g, slab(0.02, 0.05, 0.3, 0.008), steel, s * 0.055, 0.0, -0.6); };
  let ward: { rim: T.Mesh[]; off: T.Mesh } | null = null;
  // Tall shield, cut corners, thick rim. The egg is regulation.
  const shield: Build = (g) => {
    const h = new T.Group(), cut = (w: number, t: number) => { const s = new T.Shape(), c = 0.12; s.moveTo(-w + c, t); s.lineTo(w - c, t); s.lineTo(w - c, t - c * 0.7); s.lineTo(w, t - c * 0.7); s.lineTo(w, -t * 0.45); s.lineTo(0, -t * 1.12); s.lineTo(-w, -t * 0.45); s.lineTo(-w, t - c * 0.7); s.lineTo(-w + c, t - c * 0.7); s.closePath(); return s; }, face = (w: number, t: number, d: number, m: T.Material, z: number) => { h.add(part(new T.ExtrudeGeometry(cut(w, t), { depth: d, bevelEnabled: false }), m, 0, 0, z)); };
    face(0.4, 0.66, 0.07, gold, -0.035); face(0.34, 0.59, 0.02, suit, -0.05); face(0.35, 0.6, 0.02, dark, 0.03); block(h, gold, 0.05, 1.0, 0.03, 0, -0.03, -0.055); block(h, gold, 0.64, 0.05, 0.03, 0, 0.14, -0.055); egg(h, 0, 0.14, -0.085, 1.05); for (const x of [-0.33, 0.33]) for (const y of [0.46, 0.14, -0.2]) bolt(h, x, y, -0.045, 0.026);
    for (const y of [0.24, -0.12]) block(h, iron, 0.5, 0.07, 0.04, 0, y, 0.065); block(h, leather, 0.06, 0.3, 0.05, 0, 0.06, 0.09); egg(h, 0.0, 0.42, 0.06, 0.5, Math.PI); h.position.set(-0.17, 0.02, 0.02); h.rotation.y = 0.55; g.add(h);
    if (!ward) { // says whether it will take the next hit: a gold glow round it, or switched off
      const glow = (w: number, t: number, z: number) => { const m = new T.Mesh(new T.ShapeGeometry(cut(w, t)), new T.MeshBasicMaterial({ color: 0xffc22e, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.position.z = z; return m; };
      ward = { rim: [glow(0.47, 0.74, 0.02), glow(0.55, 0.84, 0.03)], off: new T.Mesh(new T.ShapeGeometry(cut(0.4, 0.66)), new T.ShaderMaterial({ uniforms: { uK: { value: 1 } }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying float vY; void main() { vY = (position.y + 0.74) / 1.4; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uK; varying float vY; void main() { float line = smoothstep(0.035, 0.0, abs(vY - uK)); gl_FragColor = vY < uK ? vec4(1.0, 0.76, 0.18, line) : vec4(mix(vec3(0.05, 0.04, 0.09), vec3(1.0, 0.76, 0.18), line), 0.78); }' })) }; ward.off.position.z = -0.15; ward.off.visible = false; h.add(...ward.rim, ward.off);
    }
  };
  // A grapple gun, loaded with the other optimistic hook.
  const hook: Build = (g) => { add(g, slab(0.11, 0.13, 0.3, 0.03), iron, 0, 0.07, -0.08); add(g, drum, cream, 0, -0.03, -0.1, 0, 0, Math.PI / 2).scale.set(0.15, 0.09, 0.15); add(g, drum, steel, 0, 0.08, -0.3, Math.PI / 2).scale.set(0.05, 0.2, 0.05); for (const s of [-1, 1]) g.add(paint(tube([new T.Vector3(0, 0.08, -0.4), new T.Vector3(s * 0.08, 0.08, -0.46), new T.Vector3(s * 0.13, 0.08, -0.4), new T.Vector3(s * 0.12, 0.08, -0.33)], 0.018, false, 8), gold)); };
  // Six barrels, fed by the bottle from the office water cooler.
  const minigun: Build = (g) => { const h = new T.Group(); add(h, slab(0.24, 0.26, 0.5, 0.04), iron, 0, 0.06, 0.02); add(h, slab(0.26, 0.08, 0.36, 0.02), hot, 0, 0.17, 0.02); add(h, slab(0.05, 0.14, 0.05, 0.015), joint, 0, 0.0, -0.36); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(h, drum, steel, Math.cos(a) * 0.075, 0.07 + Math.sin(a) * 0.075, -0.55, Math.PI / 2).scale.set(0.055, 0.66, 0.055); } for (const z of [-0.4, -0.82]) { add(h, drum, z < -0.5 ? hot : joint, 0, 0.07, z, Math.PI / 2).scale.set(0.25, 0.05, 0.25); } add(h, drum, lamp, 0, 0.38, 0.06).scale.set(0.28, 0.3, 0.28); add(h, drum, lamp, 0, 0.22, 0.06).scale.set(0.12, 0.08, 0.12); for (const y of [0.32, 0.42]) add(h, drum, steel, 0, y, 0.06).scale.set(0.29, 0.015, 0.29); g.add(h); };
  const limb = (s: number, clad: Build) => { const g = pair(new T.Group(), clad, bareArm); g.position.set(s * 0.47, 1.56, 0); torso.add(g); return g; };
  const arms = [limb(-1, (g) => arm(g, kind === 'assault' ? mallet : kind === 'bulwark' ? shield : light ? hook : tech ? spanner : undefined)), limb(1, (g) => arm(g, undefined, true))];
  // The gun sits in his right hand but can point anywhere. rest: how he carries it. muzzle: where the water comes out.
  const gun = new T.Group(); (kind === 'tactical' ? rifle : far ? longGun : big ? minigun : pistol)(gun); fuse(gun); arms[1].add(gun);
  const rest = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), big ? 0.42 : 0), muzzle = kind === 'tactical' ? new T.Vector3(0, 0.07, -0.73) : far ? new T.Vector3(0, 0.07, -1.24) : big ? new T.Vector3(0, 0.07, -0.9) : new T.Vector3(0, 0.1, -0.37), hand = new T.Vector3();

  const cloths = mat(0x3a3030, { rough: 0.95, metal: 0 });
  // The Bulwark wears a long cloth over it all. It goes with his trousers.
  const cloth = [-1, 1].map((f) => { const g = new T.Group(); if (kind === 'bulwark') { const v = new T.Group(); for (const [x, m, w] of [[0, cloths, 0.36], [-0.12, gold, 0.02], [0.12, gold, 0.02]] as const) for (let i = 0; i < 5; i++) block(v, m, w + (m === cloths ? i * 0.012 : 0), 0.18, m === cloths ? 0.022 : 0.03, x * (1 + i * 0.05), -0.08 - i * 0.165, f * (0.02 + Math.sin(i * 1.4) * 0.018), f * -0.05); g.add(fuse(v)); } g.position.set(0, 1.12, f * 0.25); body.add(g); return g; });
  if (tech) { // a leather apron, and the hoses he has no idea what to do with
    const v = new T.Group(); for (let i = 0; i < 5; i++) block(v, cloths, 0.4 - i * 0.012, 0.16, 0.022, 0, -0.08 - i * 0.145, -0.02 - Math.sin(i * 1.4) * 0.012, 0.05); for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.085, l = k === 1 || k === 2 ? 0.66 : 0.58; add(v, drum, joint, x, -l / 2, -0.06).scale.set(0.055, l, 0.055); for (let i = 0; i < 8; i++) add(v, drum, steel, x, -0.05 - (i * l) / 9, -0.06).scale.set(0.066, 0.028, 0.066); add(v, drum, gold, x, -l - 0.03, -0.06).scale.set(0.075, 0.09, 0.075); } cloth[0].add(fuse(v));
  }
  if (far) { // the cloak: a sheet in strips, worn through at the bottom
    const v = new T.Group(); v.add(paint(sheet(), wool)); for (const [x, y, w, h, m] of [[-0.55, 0.22, 0.3, 0.09, 0], [0.4, 0.36, 0.36, 0.1, 1], [-0.2, 0.5, 0.3, 0.08, 1], [0.62, 0.66, 0.24, 0.09, 0], [-0.66, 0.7, 0.26, 0.1, 1], [0.05, 0.78, 0.28, 0.07, 0], [0.1, 0.2, 0.24, 0.06, 1]] as const) v.add(paint(blot(x, y, w, h), m ? shade2 : mat(0x667048, { rough: 0.95, metal: 0 })));
    cloth[1].add(fuse(v)); cloth[1].position.set(0, 1.72, 0.56); torso.add(cloth[1]);
  }
  // What the Techmarine carries on his back whatever else he is wearing: a claw, a loose cable, and the gun that aims itself.
  let turret: T.Group | null = null; const spout = new T.Vector3(0, 0, -0.5);
  if (tech) {
    const back = new T.Group(), link = (a: T.Vector3, b: T.Vector3, r: number, m: T.Material) => { const q = add(back, drum, m, 0, 0, 0); q.position.copy(a).add(b).multiplyScalar(0.5); q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); q.scale.set(r * 2, a.distanceTo(b), r * 2); }, knob = (v: T.Vector3, r: number) => back.add(part(ball, iron, v.x, v.y, v.z, r * 2, r * 2, r * 2));
    add(back, slab(0.62, 0.16, 0.16, 0.04), iron, 0, 1.66, 0.4); for (const s of [-1, 1]) add(back, slab(0.05, 0.4, 0.03, 0.01), leather, s * 0.17, 1.52, 0.225);
    const g0 = new T.Vector3(0.3, 1.68, 0.46), g1 = new T.Vector3(0.56, 1.9, 0.6), g2 = new T.Vector3(0.5, 2.1, 0.3); link(g0, g1, 0.045, steel); link(g1, g2, 0.04, steel); for (const v of [g0, g1, g2]) knob(v, 0.075);
    const c0 = new T.Vector3(-0.3, 1.68, 0.46), c1 = new T.Vector3(-0.62, 1.78, 0.62), c2 = new T.Vector3(-0.62, 2.16, 0.5), c3 = new T.Vector3(-0.56, 2.2, 0.16); link(c0, c1, 0.06, steel); link(c1, c2, 0.065, iron); link(c2, c3, 0.055, steel); knob(c0, 0.085); knob(c1, 0.11); knob(c2, 0.1); knob(c3, 0.09); for (let i = 0; i < 3; i++) add(back, slab(0.17, 0.045, 0.17, 0.015), steel, -0.62, 1.88 + i * 0.08, 0.59 - i * 0.026); for (const s of [-1, 0, 1]) { add(back, slab(0.05, 0.05, 0.2, 0.015), steel, -0.56 + s * 0.09, 2.2 + (s ? -0.03 : 0.07), 0.05, s ? 0.1 : -0.25, s * -0.35); add(back, slab(0.04, 0.04, 0.13, 0.012), hot, -0.56 + s * 0.1, 2.17 + (s ? -0.01 : 0.045), -0.08, s ? -0.2 : 0.35, s * 0.4); }
    back.add(paint(tube([new T.Vector3(0.24, 1.5, 0.45), new T.Vector3(0.55, 1.28, 0.6), new T.Vector3(0.82, 1.3, 0.42), new T.Vector3(0.86, 1.52, 0.3), new T.Vector3(0.8, 1.66, 0.22)], 0.032, false, 26), joint)); for (const s of [-1, 1]) add(back, slab(0.03, 0.11, 0.035, 0.01), steel, 0.79 + s * 0.035, 1.72, 0.2, 0, 0, s * -0.4);
    torso.add(fuse(back)); turret = new T.Group(); add(turret, slab(0.19, 0.2, 0.42, 0.04), iron, 0, 0, 0.02); add(turret, slab(0.2, 0.05, 0.3, 0.015), hot, 0, 0.1, 0.02); add(turret, drum, steel, 0, 0.015, -0.32, Math.PI / 2).scale.set(0.13, 0.3, 0.13); add(turret, drum, joint, 0, 0.015, -0.47, Math.PI / 2).scale.set(0.17, 0.06, 0.17); add(turret, drum, lamp, 0, 0.19, 0.06, Math.PI / 2).scale.set(0.16, 0.24, 0.16); add(turret, slab(0.12, 0.1, 0.16, 0.02), iron, -0.15, 0.03, 0.02); add(turret, drum, screen, -0.15, 0.03, -0.07, Math.PI / 2).scale.set(0.07, 0.03, 0.07); fuse(turret); turret.position.set(0.5, 2.22, 0.3); torso.add(turret);
  }

  /** 0 full armour, 1 no helmet, 2 no top, 3 underwear, 4 censored. */
  const wear = (n: number) => {
    helmet.visible = n < 1; mug.visible = n >= 1; shell.visible = n < 2; bare.visible = n >= 2; hips.visible = n < 3; pants.visible = n === 3; censor.visible = n >= 4; for (const c of cloth) c.visible = n < (far ? 2 : 3);
    for (const g of arms) { g.children[0].visible = n < 2; g.children[1].visible = n >= 2; } for (const g of [...legs, ...knees]) { g.children[0].visible = n < 3; g.children[1].visible = n >= 3; }
    hand.copy(FIST); if (n >= 2) hand.set(0, -0.72, 0); gun.position.copy(hand); gun.quaternion.copy(rest); gun.visible = n < 2;
    arms.forEach((g, i) => g.position.set((i ? 1 : -1) * (n < 2 ? 0.47 : 0.38), n < 2 ? 1.56 : 1.55, 0)); legs.forEach((g, i) => { g.position.x = (i ? 1 : -1) * (n < 3 ? 0.21 : 0.15); });
  };
  // Copies of each layer, to throw at the camera when it comes off.
  const pile = (...from: [T.Object3D, number, number?][]) => { const g = new T.Group(); for (const [o, y, x = 0] of from) { const c = o.clone(); c.position.y += y; c.position.x += x; c.visible = true; g.add(c); } g.visible = false; return g; };
  const lost = [pile([helmet, 0]), pile([shell, -1.5]), pile([hips, -1.0], [legs[0].children[0], 0, -0.2], [legs[1].children[0], 0, 0.2], [knees[0].children[0], -KNEE, -0.2], [knees[1].children[0], -KNEE, 0.2]), pile([pants, -1.0])];
  if (big) lost.push(pile([plate, -1.4]));
  wear(0);
  return { torso, gun, rest, turret, spout, rifled: kind === 'tactical' || far, tool: kind === 'assault' || tech, muzzle, hand, plate, ward: ward as { rim: T.Mesh[]; off: T.Mesh } | null, kind, root, body, head, legs, knees, arms, cloth, wear, lost, censor };
}
export type Hero = ReturnType<typeof makeHero>;

/** What the Techmarine calls in: four legs, one gun, no patience. It stands right over the track, and he runs through between its feet. */
const LEGS = 4.1;
export function makeSentry() {
  const root = new T.Group(), base = new T.Group(), top = new T.Group(), iron = mat(0x3a3f55), steel = mat(C.steel), navy = mat(0x1a2242, { rough: 0.36, metal: 0.4, wear: 1, grain: 'paint' }), white = mat(0xffffff), hot = mat(C.hot), lamp = mat(C.lamp, { glow: 0.3, rough: 0.08 }), yolk = mat(0xffc21a);
  const add = (to: T.Group, g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { const q = part(g, m, x, y, z, sx, sy, sz); q.rotation.set(rx, 0, rz); to.add(q); return q; };
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const leg = (a: T.Vector3, b: T.Vector3, r: number, m: T.Material) => { const q = add(base, drum, m, 0, 0, 0, r * 2, a.distanceTo(b), r * 2); q.position.copy(a).add(b).multiplyScalar(0.5); q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); }, hip = new T.Vector3(x * 0.4, LEGS, z * 0.3), knee = new T.Vector3(x * 2.9, LEGS - 0.5, z * 0.8), foot = new T.Vector3(x * 3.5, 0.1, z * 1.1); leg(hip, knee, 0.13, navy); leg(knee, foot, 0.1, steel); add(base, ball, iron, knee.x, knee.y, knee.z, 0.42, 0.42, 0.42); add(base, slab(0.6, 0.14, 0.6, 0.04), iron, foot.x, 0.07, foot.z); add(base, drum, yolk, x * 3.38, 0.9, z * 1.04, 0.26, 0.16, 0.26, 0, x * 0.17); }
  add(base, drum, iron, 0, LEGS, 0, 1.2, 0.4, 1.2); add(base, drum, yolk, 0, LEGS + 0.2, 0, 1.3, 0.08, 1.3); root.add(fuse(base));
  add(top, slab(0.8, 0.62, 0.95, 0.08), navy, 0, 0.36, 0.1); add(top, slab(0.84, 0.12, 0.7, 0.03), hot, 0, 0.7, 0.1); add(top, slab(0.5, 0.1, 0.02, 0.01), white, 0, 0.5, -0.39);
  for (const s of [-1, 1]) { add(top, drum, steel, s * 0.21, 0.28, -0.75, 0.17, 0.75, 0.17, Math.PI / 2); add(top, drum, iron, s * 0.21, 0.28, -1.1, 0.24, 0.14, 0.24, Math.PI / 2); }
  add(top, drum, lamp, 0, 1.0, 0.18, 0.44, 0.5, 0.44); add(top, drum, steel, 0, 1.27, 0.18, 0.47, 0.05, 0.47); add(top, ball, new Surf(0xff3020, { glow: 0.6 }), 0, 0.52, -0.4, 0.13, 0.13, 0.08);
  top.position.y = LEGS + 0.25; fuse(top); top.scale.setScalar(1.5); root.add(top); root.visible = false; return { root, top };
}
