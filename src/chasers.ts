// The six things that chase him: what each looks like, how it closes in round the screen, and what it does when it gets him.
// All of them face the player (-z) and stand on y = 0. Every scene is a plain function of time, so skipping one breaks nothing.
import * as T from 'three';
import { C, ball, box, card, drum, ease, fuse, mat, mix, part, partsOf, pip, rod, slab, unit } from './build';
import type { Hero } from './hero';
import type { Hunter } from './hunters';
import type { Surf } from './surface';

/** What a death scene may use. */
export interface Stage { h: Hero; now: number; skin: Surf; run(speed: number, scared: number): void; stand(): void; helmet: T.Object3D; bump(v: number): void }
export interface Beast {
  /** The chaser alone, for the title screen; and the things it only needs in its scene. */
  body: T.Group; props: T.Group; floor: number; sky: number;
  /** On the title: how big, how high, how far back. */
  title: [scale: number, y: number, z: number];
  /** The part of the stage that has to fit on the screen. */
  shot: { w: number; h: number; y: number; x?: number };
  idle(now: number): void;
  act(u: number, s: Stage): void;
}
/** How a chaser closes in round the edges of the screen during a run. */
export interface Rim { color: number; lump: number; geo: T.BufferGeometry; n: number; wide: number; long: number; poke: number; shape(a: number): number; at(i: number, n: number): { a: number; k: number; tilt: number } }

type Spec = [g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, sx?: number, sy?: number, sz?: number, rx?: number, ry?: number, rz?: number];
function kit(specs: Spec[]) { const to = new T.Group(); for (const [g, m, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0] of specs) { const p = part(g, m, x, y, z, sx, sy, sz); p.rotation.set(rx, ry, rz); to.add(p); } return to; }
const model = (specs: Spec[]) => fuse(kit(specs));
const cone = new T.ConeGeometry(0.5, 1, 10), roof = new T.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4), brick = new T.BoxGeometry(1, 1, 1), hoop = new T.TorusGeometry(1, 0.16, 10, 30), H = Math.PI / 2;
const INK = mat(0x1a1218), WHITE = mat(0xffffff), GOLD = mat(0xe9ab22, { rough: 0.24, metal: 0.75, wear: 0 }), GOLD2 = mat(0xb8770f, { rough: 0.35, metal: 0.7, wear: 0 }), BONE = mat(0xf2e3b8, { rough: 0.6, soft: 0.3, wear: 0 }), TOOTH = mat(C.tooth), STEEL = mat(C.steel);
const pair = (f: (s: number) => Spec[]) => [-1, 1].flatMap(f);
/** 0 before a, 1 after b, smooth in between. */
const over = (u: number, a: number, b: number) => { const k = unit((u - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Up and down again within the time. */
const hop = (u: number, a: number, b: number) => Math.sin(unit((u - a) / (b - a)) * Math.PI);
/** Lands with a wobble. */
const boing = (u: number, a: number) => (u < a ? 0 : 1 + Math.exp(-(u - a) * 7) * Math.sin((u - a) * 26) * 0.45 - Math.exp(-(u - a) * 16));

/** Words on a board, facing the player. */
function sign(text: string, w: number, h: number, ink: string, paper: string | null, edge = ink) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / w); const p = c.getContext('2d')!, t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; const W = c.width, HH = c.height;
  const draw = () => {
    p.clearRect(0, 0, W, HH); if (paper) { p.fillStyle = paper; p.beginPath(); p.roundRect(6, 6, W - 12, HH - 12, 26); p.fill(); } p.strokeStyle = edge; p.lineWidth = 16; p.beginPath(); p.roundRect(20, 20, W - 40, HH - 40, 18); p.stroke();
    const lines = text.split('\n'); let size = (HH * 0.72) / lines.length; p.font = `${size}px "Bowlby One", "Arial Black", sans-serif`; size *= Math.min(1, (W * 0.84) / Math.max(...lines.map((l) => p.measureText(l).width))); p.font = `${size}px "Bowlby One", "Arial Black", sans-serif`;
    p.fillStyle = ink; p.textAlign = 'center'; p.textBaseline = 'middle'; lines.forEach((l, i) => p.fillText(l, W / 2, HH / 2 + (i - (lines.length - 1) / 2) * size * 1.1 + size * 0.04)); t.needsUpdate = true;
  };
  draw(); void document.fonts?.load('64px "Bowlby One"').then(draw, () => {});
  const m = new T.Mesh(card, new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })); m.rotation.y = Math.PI; m.scale.set(w, h, 1); m.renderOrder = 5; const g = new T.Group(); g.add(m); return g;
}
const place = (o: T.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
const group = (...o: T.Object3D[]) => { const g = new T.Group(); g.add(...o); return g; };
/** Puts him somewhere, facing the player. */
function put(s: Stage, x: number, y: number, z: number, turn = 0, size = 1) { const r = s.h.root; r.visible = size > 0.02; r.position.set(x, y, z); r.rotation.set(0, turn, 0); r.scale.setScalar(Math.max(0.02, size)); }
const arms = (h: Hero, lift: number, out: number, wave = 0) => { h.arms[0].rotation.set(0, 0, -lift * out - wave); h.arms[1].rotation.set(0, 0, lift * out + wave); };

/* ------------------------------ Gulp ------------------------------ */
function gulp(): Beast {
  const skin = mat(C.worm), gum = mat(C.gum), body = new T.Group(), all = new T.Group(), mouth = new T.Group(), props = new T.Group();
  const specs: Spec[] = [[new T.CircleGeometry(3.15, 40), mat(C.throat), 0, 0, 0.9, 1, 1, 1, 0, Math.PI], [new T.CircleGeometry(1.7, 32), mat(0x1a0410, { rough: 0.3, wear: 0 }), 0, 0, 0.85, 1, 1, 1, 0, Math.PI]];
  for (let i = 0; i < 7; i++) specs.push([new T.TorusGeometry(3.3 + Math.sin(i * 0.9) * 0.25, i ? 1.0 : 0.62, 12, 40), i ? skin : gum, 0, 0, i ? 0.8 + i * 1.5 : 0]);
  for (const s of [-1, 1]) specs.push([ball, WHITE, s * 1.5, 3.95, -0.3, 1.5, 1.5, 1.2], [ball, INK, s * 1.32, 3.85, -0.82, 0.55, 0.6, 0.35]);
  const fang = mat(0xe6d3a4, { rough: 0.3, soft: 0.35, wear: 0 }), long = new T.ConeGeometry(0.34, 1.35, 14, 3), t: Spec[] = [];
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, l = i % 2 ? 1 : 0.72; t.push([long, fang, Math.cos(a) * (3.05 - l * 0.5), Math.sin(a) * (3.05 - l * 0.5), -0.1, 1, l, 1, 0, 0, a + H]); }
  // The lips only show when she shuts her mouth.
  const lips = model([[new T.TorusGeometry(1.75, 1.45, 12, 40), gum, 0, 0, 0.5, 1, 1, 0.45], [ball, mat(0x4a0c28), 0, 0, 0.3, 1.2, 0.5, 0.5]]); lips.visible = false;
  const lids = model(pair((s) => [[ball, skin, s * 1.5, 4.2, -0.34, 1.66, 1.3, 1.36]])); lids.visible = false;
  mouth.add(model(t)); all.add(model(specs), mouth, lips, lids); all.position.y = 3.4; body.add(all);
  const lump = model([[ball, skin, 0, 0, 0, 2.6, 2.6, 2.6]]); lump.visible = false; all.add(lump);
  const gas = Array.from({ length: 7 }, (_, i) => { const p = part(ball, new T.MeshBasicMaterial({ color: 0xa8cf3a, transparent: true, opacity: 0.5, depthWrite: false }), 0, 0, 0); p.userData.i = i; props.add(p); return p; });
  return {
    body, props, floor: 0x7a2450, sky: 0x5a1238, title: [1.75, 0, 7.5], shot: { w: 6.6, h: 8.6, y: 3.3 },
    idle(now) { const c = Math.sin(now * 5); all.scale.set(1 + c * 0.02, 1 - c * 0.04, 1); lips.visible = lids.visible = lump.visible = false; mouth.scale.setScalar(1); all.position.set(0, 3.4, 0); },
    act(u, s) {
      const bite = over(u, 0.7, 0.98), shut = u > 0.96 && u < 2.95, chew = shut && u < 2.4 ? Math.abs(Math.sin((u - 0.95) * Math.PI * 2)) : 0, burp = unit((u - 2.95) / 0.12) * (1 - over(u, 3.7, 3.95));
      all.scale.set(1 + chew * 0.09 + burp * 0.12, 1 - chew * 0.16 + burp * 0.08, 1); all.position.set(Math.sin(u * 40) * burp * 0.06, 3.4 - bite * 0.2 - over(u, 2.4, 2.8) * 0.1, mix(7, 2.2, over(u, 0, 0.7)) - hop(u, 0.62, 1.15) * 2.6);
      lips.visible = shut || u > 3.95; lids.visible = u > 2.5 && u < 2.95 || u > 4.1; mouth.scale.setScalar(shut || u > 3.95 ? 0.72 : 1);
      lump.visible = u > 2.4 && u < 2.95; lump.position.set(0, mix(-2.4, -3.4, over(u, 2.4, 2.95)), mix(-0.2, 2.5, over(u, 2.4, 2.95)));
      if (u < 0.98) { s.run(16, 1); put(s, Math.sin(u * 9) * 0.35, bite * 1.9, mix(-1.2, 2.2, bite), 0, 1 - bite * 0.35); } else s.h.root.visible = false;
      const f = u - 3.05; s.helmet.visible = f > 0; // all that is left
      if (f > 0) { const fly = Math.min(f, 1), more = unit((f - 1) / 0.5); s.helmet.position.set(-1.1 * fly - more * 0.35, 2.2 + 3 * fly - 4.85 * fly * fly + Math.sin(more * Math.PI) * 0.5, 2 - 4.4 * fly); s.helmet.rotation.set(-f * 6 * (1 - more), 0.5 * more, 1.1 * more); s.helmet.scale.setScalar(1.5); }
      for (const p of gas) { const i = p.userData.i as number, k = unit((f - i * 0.05) / 0.9); p.visible = k > 0 && k < 1; p.position.set(Math.cos(i * 2.4) * k * 1.7, 3.1 + Math.sin(i * 2.4) * k * 1.1 + k * 0.6, 1.4 - k * 3); p.scale.setScalar(0.5 + k * 1.6); (p.material as T.MeshBasicMaterial).opacity = 0.5 * (1 - k); }
    },
  };
}

/* ------------------------------ Dad ------------------------------ */
function dad(): Beast {
  const robe = mat(0x6a3aa8, { rough: 0.95, soft: 0.6, wear: 0 }), trim = mat(0xf2e6cf, { rough: 0.95, soft: 0.6, wear: 0 }), slip = mat(0xff8fb4, { rough: 0.95, soft: 0.6, wear: 0 }), pit = mat(0x20120a), body = new T.Group(), props = new T.Group();
  // The throne. Solid gold, no lid lock, two rockets.
  const throne = model([[drum, GOLD, 0, 0.75, 0.3, 2.1, 1.5, 2.5], [drum, GOLD2, 0, 0.12, 0.3, 2.9, 0.26, 3.3], [ball, GOLD, 0, 1.95, 0.1, 3.7, 2.3, 4], [hoop, GOLD, 0, 2.72, -0.1, 1.55, 1.72, 1.5, H], [slab(3.7, 3, 1.1, 0.2), GOLD, 0, 4, 2.45], [slab(4.1, 0.34, 1.4, 0.12), GOLD2, 0, 5.6, 2.45], [new T.CylinderGeometry(1.75, 1.75, 0.16, 30), GOLD, 0, 4.4, 1.72, 1, 1, 1, H - 0.12],
    ...pair((s): Spec[] => [[drum, GOLD2, s * 2.15, 1.7, 1.3, 1.05, 2.6, 1.05], [cone, mat(C.red), s * 2.15, 3.5, 1.3, 1.1, 1.1, 1.1], [cone, INK, s * 2.15, 0.35, 1.3, 1.3, 0.8, 1.3], [hoop, GOLD, s * 2.15, 2.4, 1.3, 0.56, 0.56, 0.6, H], [ball, mat(0xd6263b, { rough: 0.15 }), s * 1.35, 5.72, 1.8, 0.42, 0.42, 0.42]]), [ball, mat(0x2aa9d8, { rough: 0.15 }), 0, 5.75, 1.8, 0.5, 0.5, 0.42]]);
  const lever = place(model([[drum, STEEL, -0.35, 0, 0, 0.16, 0.8, 0.16, 0, 0, H], [ball, mat(C.red), -0.8, 0, 0, 0.42, 0.42, 0.42]]), -1.85, 4.9, 1.9);
  const fire = [-1, 1].map((s) => { const f = part(cone, new T.MeshBasicMaterial({ color: 0xffa51e, transparent: true, opacity: 0.92, depthWrite: false }), s * 2.15, -0.5, 1.3, 0.9, 1.6, 0.9); f.rotation.x = Math.PI; return f; });
  const sat = model([[ball, robe, 0, 4.15, 0.35, 2.7, 3.3, 2], [ball, robe, 0, 3.05, 0.1, 3.1, 1.5, 2.6], [slab(0.5, 1.9, 0.5, 0.1), pit, 0, 4.5, -0.55], ...Array.from({ length: 4 }, (_, i): Spec => [hoop, BONE, 0, 5.2 - i * 0.38, -0.42, 0.42 - i * 0.03, 0.17, 0.5, 0.3]), [drum, BONE, 0, 5.7, 0.2, 0.36, 0.9, 0.36], [slab(3, 0.26, 2.2, 0.1), trim, 0, 3.55, 0.2],
    ...pair((s): Spec[] => [[slab(0.34, 2.1, 0.3, 0.12), trim, s * 0.52, 4.6, -0.62, 1, 1, 1, 0.1, 0, s * -0.12], [drum, robe, s * 0.8, 3.1, -1.1, 1.1, 2.4, 1.1, H], [hoop, trim, s * 0.8, 3.1, -2.25, 0.52, 0.52, 0.8], [drum, BONE, s * 0.8, 2, -2.3, 0.28, 2.1, 0.28], [ball, BONE, s * 0.8, 3.02, -2.32, 0.52, 0.52, 0.52], [ball, slip, s * 0.85, 0.62, -2.6, 0.95, 0.75, 1.6], [ball, slip, s * 0.85 - 0.22, 1.12, -3, 0.2, 0.7, 0.16], [ball, slip, s * 0.85 + 0.22, 1.12, -3, 0.2, 0.7, 0.16], [pip, INK, s * 0.85 - 0.18, 0.84, -3.3, 0.13, 0.13, 0.1], [pip, INK, s * 0.85 + 0.18, 0.84, -3.3, 0.13, 0.13, 0.1]])]);
  const cap = mat(0xd9e6f5, { rough: 0.95, soft: 0.6, wear: 0 }), night = mat(0x4f7fd0, { rough: 0.95, soft: 0.6, wear: 0 });
  const skull = model([[ball, BONE, 0, 1.15, 0, 2.3, 2.1, 2.2], [ball, BONE, 0, 0.62, -0.45, 1.5, 1.1, 1.2], [cone, pit, 0, 0.82, -1.06, 0.34, 0.42, 0.1], ...pair((s): Spec[] => [[ball, pit, s * 0.48, 1.2, -0.86, 0.72, 0.68, 0.5], [ball, BONE, s * 0.78, 0.72, -0.62, 0.55, 0.42, 0.55], [hoop, INK, s * 0.48, 1.2, -1.13, 0.4, 0.4, 0.35], [ball, trim, s * 0.32, 0.46, -1.1, 0.72, 0.34, 0.34, 0, 0, s * -0.25], [slab(0.62, 0.17, 0.2, 0.06), trim, s * 0.5, 1.72, -1.05, 1, 1, 1, 0, 0, s * -0.22]]), [slab(0.24, 0.08, 0.08), INK, 0, 1.24, -1.18], ...Array.from({ length: 6 }, (_, i): Spec => [slab(0.15, 0.24, 0.14, 0.04), TOOTH, (i - 2.5) * 0.17, 0.2, -0.95]),
    [ball, night, 0, 1.75, 0.1, 2.2, 1.3, 2.1], [hoop, cap, 0, 1.7, 0.05, 1.06, 1.0, 1.3, H + 0.1], [cone, night, 0.55, 2.55, 0.2, 1.5, 1.5, 1.4, 0, 0, -0.75], [cone, night, 1.25, 2.55, 0.2, 0.7, 1.2, 0.7, 0, 0, -2.1], [ball, cap, 1.75, 2.15, 0.2, 0.56, 0.56, 0.56]]);
  const glow = kit(pair((s) => [[ball, new T.MeshBasicMaterial({ color: 0xffd84a }), s * 0.46, 1.18, -1.05, 0.24, 0.24, 0.14]])), jaw = place(model([[ball, BONE, 0, -0.12, -0.5, 1.3, 0.62, 1.1], ...Array.from({ length: 6 }, (_, i): Spec => [slab(0.14, 0.2, 0.12, 0.04), TOOTH, (i - 2.5) * 0.16, 0.12, -0.92])]), 0, 0, 0);
  const head = place(group(skull, glow, jaw), 0, 6.1, 0);
  const hand = (point: boolean): Spec[] => [[ball, BONE, 0, -2.45, -0.1, 0.62, 0.5, 0.4], ...Array.from({ length: 4 }, (_, i): Spec => (point && i !== 1 ? [ball, BONE, (i - 1.5) * 0.17, -2.66, -0.22, 0.2, 0.24, 0.3] : [drum, BONE, (i - 1.5) * 0.17, point ? -3.05 : -2.95, -0.1, point ? 0.19 : 0.13, point ? 1.05 : 0.78, point ? 0.19 : 0.13]))];
  const limb = (point: boolean, extra: Spec[] = []) => model([[drum, robe, 0, -0.62, 0, 0.95, 1.6, 0.95], [hoop, trim, 0, -1.4, 0, 0.46, 0.46, 0.8, H], [drum, BONE, 0, -1.85, 0, 0.24, 1, 0.24], ...hand(point), ...extra]);
  const wag = place(limb(true), -1.35, 5.25, 0.1), news = place(limb(false, [[slab(1.7, 0.08, 2.3, 0.03), mat(0xeee4cc), 0, -2.9, -0.4, 1, 1, 1, 0.1], ...Array.from({ length: 5 }, (_, i): Spec => [slab(1.35, 0.03, 0.12, 0.01), INK, 0, -2.96, -1.2 + i * 0.38, 1, 1, 1, 0.1])]), 1.35, 5.25, 0.1);
  const all = group(throne, lever, ...fire, sat, head, wag, news); body.add(all);
  // The water, the duck and the way out.
  const pool = new T.Mesh(new T.CircleGeometry(1, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uT; varying vec2 vP; void main() { float r = length(vP), a = atan(vP.y, vP.x); float s = sin(a * 3.0 + log(r + 0.06) * 6.0 + uT * 9.0); vec3 c = mix(vec3(0.1, 0.45, 0.85), vec3(0.75, 0.95, 1.0), smoothstep(0.35, 0.9, s)); c *= smoothstep(0.02, 0.45, r); gl_FragColor = vec4(c, smoothstep(1.0, 0.94, r)); }' })); pool.rotation.x = -H; pool.renderOrder = 2;
  const duck = model([[ball, mat(0xffd21f, { rough: 0.25 }), 0, 0.32, 0.1, 0.9, 0.64, 1.15], [ball, mat(0xffd21f, { rough: 0.25 }), 0, 0.85, -0.3, 0.64, 0.6, 0.62], [cone, mat(0xff7a1a), 0, 0.82, -0.68, 0.32, 0.36, 0.14, -H], ...pair((s): Spec[] => [[pip, INK, s * 0.17, 0.97, -0.57, 0.12, 0.14, 0.08]])]); props.add(pool, duck);
  const talk = (k: number, now: number) => { jaw.position.y = -Math.abs(Math.sin(now * 11)) * 0.26 * k; };
  const burn = (now: number, k: number) => fire.forEach((f, i) => { f.scale.y = (1.7 + Math.sin(now * 37 + i * 2) * 0.35) * k; f.position.y = 0.1 - f.scale.y / 2; f.visible = k > 0.02; });
  return {
    body, props, floor: 0x3c6f8f, sky: 0x1d4c7a, title: [1.15, 1.0, 5.5], shot: { w: 6.8, h: 9.6, y: 4.1 },
    idle(now) { all.position.set(0, Math.sin(now * 1.7) * 0.15, 0); all.rotation.set(0, Math.sin(now * 0.8) * 0.06, 0); burn(now, 1); head.rotation.set(0.12, Math.sin(now * 1.3) * 0.16, 0); talk(Math.max(0, Math.sin(now * 0.9)), now); wag.rotation.set(1.9, 0, -0.35 + Math.sin(now * 6) * 0.16); news.rotation.set(1.15, 0, 0.3); lever.rotation.z = 0; },
    act(u, s) {
      const land = over(u, 0, 0.35), on = u < 1.4 || (u > 1.75 && u < 2.7) || (u > 3.2 && u < 4.2) ? 1 : 0, sad = over(u, 1.6, 1.9) * (1 - over(u, 2.8, 3.1)), pull = hop(u, 2.95, 3.5), gone = over(u, 3.7, 4.9);
      all.position.set(0, (1 - land) * 5, 1.6); all.rotation.set(0, 0, 0); burn(s.now, 1 - land); talk(on, s.now);
      head.rotation.set(0.42 + sad * 0.15 - over(u, 5, 5.3) * 0.25, Math.sin(u * 5.2) * (0.07 + sad * 0.3), sad * 0.12);
      wag.rotation.set(mix(mix(1.75, 0.5, sad), -0.3, pull), 0, mix(-0.1 + Math.sin(u * 15) * 0.26 * (1 - sad), -2.1, pull)); lever.rotation.z = pull * 0.8; news.rotation.set(1.2 + over(u, 5, 5.4) * 0.75, 0, 0.3 - over(u, 5, 5.4) * 0.25);
      const w = over(u, 3.4, 3.8) * (1 - over(u, 4.95, 5.25)); pool.visible = w > 0.01; pool.scale.setScalar(Math.max(0.01, w * 2.5)); pool.position.set(0, 0.04, -3.2); (pool.material as T.ShaderMaterial).uniforms.uT.value = u;
      const a = gone * gone * 22, r = Math.sin(gone * Math.PI) * 1.1; s.stand(); if (u < 3.5) { s.h.head.rotation.x = -0.5; s.h.arms[0].rotation.set(0.1, 0, 0.12); s.h.arms[1].rotation.set(0.1, 0, -0.12); s.h.legs[0].rotation.x = Math.max(0, Math.sin(u * 5)) * 0.35; } else arms(s.h, 2.6, 1, Math.sin(u * 22) * 0.3);
      put(s, Math.sin(a) * r, -gone * 2.6, -3.2 + Math.cos(a) * r - r, a, 1.05 - gone * 0.3); if (u > 4.95) s.h.root.visible = false;
      const d = boing(u, 5.25); duck.visible = d > 0; duck.scale.setScalar(Math.max(0.01, d * 1.1)); duck.position.set(0, hop(u, 5.25, 5.6) * 1.1, -3.4); duck.rotation.y = 0.4;
    },
  };
}

/* ------------------------------ The Pile of Shame ------------------------------ */
const GREY = mat(0x9ea3aa, { rough: 0.75, metal: 0, wear: 0 }), GREY2 = mat(0x7d828a, { rough: 0.75, metal: 0, wear: 0 });
/** One soldier nobody ever painted. */
const mini = () => kit([[rod, GREY2, 0, 0.05, 0, 0.8, 0.1, 0.8], [brick, GREY, -0.15, 0.32, 0, 0.17, 0.5, 0.2], [brick, GREY, 0.15, 0.32, 0, 0.17, 0.5, 0.2], [brick, GREY, 0, 0.74, 0, 0.44, 0.44, 0.32], [pip, GREY, -0.32, 0.88, 0, 0.36, 0.34, 0.36], [pip, GREY, 0.32, 0.88, 0, 0.36, 0.34, 0.36], [pip, GREY, 0, 1.08, -0.02, 0.28, 0.3, 0.28], [brick, GREY2, 0.1, 0.62, -0.28, 0.12, 0.16, 0.62], [brick, GREY, -0.26, 0.66, -0.14, 0.12, 0.14, 0.36, 0, 0.5]]);
const heapSpots = (n: number, seed: number) => { let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; return Array.from({ length: n }, () => { const a = rnd() * Math.PI * 2, h = rnd() ** 1.35, w = Math.sqrt(rnd()) * 0.35 + 0.65; return { x: Math.cos(a) * w * (1 - h) * 3.7, y: h * 6 - 0.1, z: Math.sin(a) * w * (1 - h) * 2.7, rx: rnd() * 7, ry: rnd() * 7, rz: rnd() * 7, s: 0.95 + rnd() * 0.55, p: rnd() }; }); };
function pile(): Beast {
  const N = 150, spots = heapSpots(N, 77), body = new T.Group(), props = new T.Group(), all = new T.Group(), heap = new T.InstancedMesh(partsOf(mini()), mat(0xffffff), N); heap.frustumCulled = false; heap.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for (let i = 0; i < N; i++) heap.setColorAt(i, new T.Color().setScalar(1.1 + spots[i].p * 0.9));
  const cardb = mat(0xb98a55, { rough: 0.95 }), tape = mat(0xe8d6a8), blue = mat(0x2b6ea8), sprue = (x: number, y: number, z: number, rz: number): Spec[] => { const m = new T.Matrix4().makeRotationZ(rz), v = new T.Vector3(); return [[-0.8, 0, 0.1, 1.7], [0.8, 0, 0.1, 1.7], [0, 0.8, 1.7, 0.1], [0, -0.8, 1.7, 0.1], [0, 0, 1.7, 0.1], [-0.3, 0.4, 0.3, 0.5], [0.35, -0.4, 0.4, 0.45]].map(([px, py, w, h]): Spec => { v.set(px, py, 0).applyMatrix4(m); return [box, GREY2, x + v.x, y + v.y, z, w, h, 0.1, 0, 0, rz]; }); };
  // Things that came with them: boxes still taped shut, glue, a brush that was never wet.
  const junk = model([[cone, GREY2, 0, 2.6, 0.5, 5.4, 5.4, 4], [slab(1.7, 1.2, 1.1, 0.05), cardb, -2.2, 1.1, -1.7, 1, 1, 1, 0.1, 0.5, 0.25], [slab(1.74, 0.22, 1.14, 0.03), tape, -2.2, 1.1, -1.7, 1, 1, 1, 0.1, 0.5, 0.25], [slab(1.5, 1, 1, 0.05), blue, 2.3, 0.8, -1.9, 1, 1, 1, 0, -0.4, -0.2], [slab(1.3, 0.9, 1, 0.05), cardb, 0.7, 5.5, 0.2, 1, 1, 1, 0.1, 0.3, 0.3], [slab(1.34, 0.2, 1.04, 0.03), tape, 0.7, 5.5, 0.2, 1, 1, 1, 0.1, 0.3, 0.3],
    [drum, WHITE, -1.6, 3.9, -0.6, 0.6, 1.2, 0.6, 0, 0, 0.6], [cone, mat(C.red), -2.15, 4.7, -0.6, 0.5, 0.8, 0.5, 0, 0, 0.6], ...sprue(1.9, 3.9, -0.7, 0.5), ...sprue(-2.6, 2.6, -0.8, -0.3)]);
  const eye = (s: number) => place(model([[ball, WHITE, 0, 0, 0, 1.35, 1.35, 1], [ball, INK, s * -0.14, -0.08, -0.42, 0.56, 0.62, 0.28], [slab(1.4, 0.26, 0.3, 0.08), GREY2, 0, 0.62, -0.34, 1, 1, 1, 0, 0, s * 0.35]]), s * 0.82, 3.35, -1.75), eyes = [eye(-1), eye(1)];
  const maw = place(model([[ball, mat(0x1c1e22), 0, 0, 0, 2.3, 1.1, 0.7], ...Array.from({ length: 5 }, (_, i): Spec => [cone, GREY, (i - 2) * 0.4, 0.38, -0.25, 0.3, 0.5, 0.2, Math.PI])]), 0, 2.05, -2.15); all.add(heap, junk, ...eyes, maw); body.add(all);
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), z = new T.Vector3();
  /** Rolls the lot: every soldier tumbles where he is, and hops now and then. */
  const tumble = (now: number, wild: number, k: number) => { spots.forEach((o, i) => { const j = Math.max(0, Math.sin(now * (5 + o.p * 4) + i)) * wild; heap.setMatrixAt(i, m.compose(p.set(o.x * (1 + j * 0.08), o.y * k + j * 0.35, o.z * (1 + j * 0.08)), q.setFromEuler(e.set(o.rx + now * wild * 3 * (o.p - 0.3), o.ry, o.rz + now * wild * 2 * (o.p - 0.6))), z.setScalar(o.s))); }); heap.instanceMatrix.needsUpdate = true; };
  const base = model([[drum, INK, 0, -0.16, 0, 2.1, 0.32, 2.1], [drum, GREY2, 0, 0.02, 0, 1.9, 0.08, 1.9]]), tag = sign('0%\nPAINTED', 2.3, 1.35, '#fff3d6', '#b3123f', '#fff3d6'); props.add(base, tag);
  return {
    body, props, floor: 0x5c6470, sky: 0x3a4250, title: [1.35, -0.4, 6], shot: { w: 7.4, h: 9.6, y: 4.1 },
    idle(now) { tumble(now, 1, 1); all.position.set(0, 0, 0); all.scale.set(1, 1 + Math.sin(now * 4) * 0.03, 1); eyes.forEach((o, i) => { o.position.y = 3.35 + Math.sin(now * 5 + i) * 0.1; }); maw.scale.set(1, 1 + Math.sin(now * 7) * 0.3, 1); },
    act(u, s) {
      const roll = over(u, 0, 1.15), calm = 1 - over(u, 1.2, 1.9), out = boing(u, 2.5), squash = hop(u, 2.3, 2.55) * 0.18; tumble(s.now, Math.max(0.03, calm), 1); all.position.set(Math.sin(s.now * 31) * 0.05 * calm, 0, mix(9, 0.2, roll)); all.scale.set(1 + squash * 0.4, 1 - squash + Math.sin(u * 14) * 0.04 * calm, 1);
      eyes.forEach((o, i) => { o.position.y = 3.35 + Math.sin(u * 9 + i) * 0.1 * calm; }); maw.scale.set(1, 1 + Math.sin(u * 14) * 0.35 * (calm + hop(u, 2.7, 3.9)), 1); if (u > 1.1 && u < 1.2) s.bump(0.5);
      if (u < 1.12) { s.run(18, 1); put(s, 0, 0, -2.6 + roll * 0.4); } else if (u < 2.5) s.h.root.visible = false; else { // now he is one of them
        s.stand(); s.h.arms[0].rotation.set(0.3, 0, -2.4); s.h.arms[1].rotation.set(1.3, 0, 0.3); s.h.legs[0].rotation.z = -0.3; s.h.legs[1].rotation.z = 0.3; s.skin.color.setRGB(-1, 0, 0); put(s, 0, 5.95 + hop(u, 2.5, 2.95) * 1.6, -0.9, Math.sin(u * 1.1) * 0.35, Math.max(0.03, out)); }
      base.visible = u >= 2.5; base.position.copy(s.h.root.position); base.scale.setScalar(Math.max(0.03, out)); const t = boing(u, 3.5); tag.visible = t > 0; tag.position.set(0, 5.05, -2.4); tag.scale.setScalar(Math.max(0.01, t)); tag.rotation.z = 0.08;
    },
  };
}

/* ------------------------------ The Blood Drive ------------------------------ */
function blood(): Beast {
  const red = mat(0xc4201c, { rough: 0.55, soft: 0.3, wear: 0 }), dark = mat(0x7d0f14, { rough: 0.6, soft: 0.2, wear: 0 }), linen = mat(0xf7f4ee, { rough: 0.9, soft: 0.4, wear: 0 }), horn = mat(0x2b1a18, { rough: 0.35 }), drop = mat(0xe0162b, { rough: 0.12, wear: 0 }), body = new T.Group(), props = new T.Group();
  const wing = (s: number) => { const g = new T.Shape(); g.moveTo(0, 0); g.lineTo(2.1, 1.9); g.lineTo(2.7, 0.3); g.lineTo(2.1, 0.5); g.lineTo(1.8, -0.7); g.lineTo(1.2, -0.1); g.lineTo(0.7, -1.1); g.closePath(); const o = place(model([[new T.ExtrudeGeometry(g, { depth: 0.12, bevelEnabled: false }), dark, 0, 0, 0, s, 1, 1]]), s * 1.3, 4.6, 1.5); return o; }, wings = [wing(-1), wing(1)];
  const drip = (x: number, y: number, z: number, k: number): Spec[] => [[ball, drop, x, y, z, k, k, k * 0.35], [cone, drop, x, y + k * 0.62, z, k * 0.82, k * 0.9, k * 0.3]];
  const trunk = model([[ball, red, 0, 3.5, 0.5, 4.4, 4.2, 3], [ball, linen, 0, 2.9, 0.22, 3.7, 3.5, 2.75], [slab(1.9, 1.5, 0.3, 0.1), linen, 0, 4.4, -1, 1, 1, 1, 0.25], ...drip(0, 4.25, -1.25, 0.62), ...pair((s): Spec[] => [[slab(0.3, 1.5, 0.3, 0.08), linen, s * 0.95, 5.2, -0.4, 1, 1, 1, 0.5, 0, s * 0.15], [drum, red, s * 1.05, 0.95, 0.3, 1.25, 1.7, 1.25], [ball, WHITE, s * 1.05, 0.35, -0.1, 1.45, 0.8, 2], [drum, linen, s * 1.05, 1.5, 0.3, 1.35, 0.3, 1.35], [ball, red, s * 2.1, 4.85, 0.4, 1.7, 1.6, 1.6]])]);
  const face = model([[ball, red, 0, 0.9, 0, 2.7, 2.3, 2.2], [ball, red, 0, 0.35, -0.25, 2.3, 1.3, 1.9], [ball, dark, 0, 0.72, -1.18, 0.5, 0.4, 0.3], ...pair((s): Spec[] => [[ball, mat(0xffe34a, { glow: 0.8 }), s * 0.58, 1.2, -0.94, 0.62, 0.52, 0.3], [ball, INK, s * 0.52, 1.17, -1.09, 0.17, 0.34, 0.12], [slab(0.95, 0.27, 0.3, 0.1), dark, s * 0.6, 1.56, -0.96, 1, 1, 1, 0, 0, s * 0.42], [cone, horn, s * 1.3, 1.75, 0, 0.7, 1.2, 0.7, 0, 0, s * -0.9], [cone, horn, s * 1.83, 2.35, 0, 0.44, 1.2, 0.44, 0, 0, s * -0.1], [cone, red, s * 1.45, 0.95, 0.1, 0.6, 0.9, 0.24, 0, 0, s * -1.3], [ball, mat(0xff7f8f), s * 0.98, 0.6, -0.92, 0.5, 0.3, 0.2]]),
    [new T.CylinderGeometry(0.98, 0.78, 0.75, 4).rotateY(Math.PI / 4), linen, 0, 2.3, -0.2, 1, 1, 0.8], [slab(1.55, 0.2, 1.2, 0.06), linen, 0, 1.96, -0.25], ...drip(0, 2.3, -0.78, 0.36)]);
  const maw = place(model([[ball, mat(0x3a050a), 0, 0, 0, 1.7, 0.8, 0.5], ...Array.from({ length: 6 }, (_, i): Spec => [cone, TOOTH, (i - 2.5) * 0.25, 0.24, -0.2, 0.22, i % 5 ? 0.3 : 0.55, 0.16, Math.PI]), ...Array.from({ length: 4 }, (_, i): Spec => [cone, TOOTH, (i - 1.5) * 0.3, -0.26, -0.2, 0.2, 0.26, 0.16])]), 0, 0.12, -1.1), head = place(group(face, maw), 0, 5.6, -0.2);
  const claw: Spec[] = [[drum, red, 0, -1, 0, 0.95, 2.1, 0.95], [ball, red, 0, -2.2, 0, 1.25, 1.1, 1.1], [drum, linen, 0, -1.55, 0, 1.08, 0.3, 1.08], ...Array.from({ length: 4 }, (_, i): Spec => [cone, horn, (i - 1.5) * 0.3, -2.85, -0.15, 0.24, 0.62, 0.24, Math.PI])];
  const armA = place(model(claw), -2.3, 4.9, 0), armB = place(model(claw), 2.3, 4.9, 0);
  // Built along y, needle down. The glass is a separate, see-through part.
  const needle = new T.Group(), ram = model([[drum, STEEL, 0, 1.4, 0, 0.16, 2, 0.16], [drum, linen, 0, 2.45, 0, 0.95, 0.16, 0.95], [drum, INK, 0, 0.4, 0, 0.92, 0.2, 0.92]]), juice = part(drum, new T.MeshBasicMaterial({ color: 0xc20f24 }), 0, 0, 0, 0.9, 1, 0.9);
  needle.add(model([[drum, linen, 0, 1.12, 0, 1.3, 0.14, 1.3], [drum, linen, 0, -1.15, 0, 1.06, 0.2, 1.06], [cone, linen, 0, -1.45, 0, 0.6, 0.5, 0.6, Math.PI], [rod, STEEL, 0, -2.1, 0, 0.09, 1.2, 0.09]]), ram, juice, part(drum, new T.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.32, depthWrite: false }), 0, 0, 0, 1.05, 2.2, 1.05));
  const fill = (k: number) => { juice.scale.y = Math.max(0.01, k * 2); juice.position.y = -1.05 + k; juice.visible = k > 0.01; ram.position.y = -1.3 + k * 2; };
  const all = group(trunk, ...wings, head, armA, armB); body.add(all, needle);
  const sticker = sign('I WAS\nBRAVE', 1.25, 1.0, '#b3123f', '#ffe14a'), bun = mat(0xd89a4a, { rough: 0.9, wear: 0 }), biscuit = model([[drum, bun, 0, 0, 0, 1.15, 0.22, 1.15, H], ...Array.from({ length: 9 }, (_, i): Spec => [pip, mat(0x4a2412), Math.cos(i * 2.4) * 0.13 * Math.sqrt(i) , Math.sin(i * 2.4) * 0.13 * Math.sqrt(i), -0.12, 0.15, 0.15, 0.1])]); props.add(sticker, biscuit);
  const flap = (now: number) => wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.25 + Math.sin(now * 7) * 0.3); });
  return {
    body, props, floor: 0xa8c4c0, sky: 0x2f6b74, title: [1.3, -0.4, 5.6], shot: { w: 7, h: 9.4, y: 4 },
    idle(now) { flap(now); all.position.set(0, Math.sin(now * 3) * 0.08, 0); head.rotation.set(0.1, Math.sin(now * 1.4) * 0.2, Math.sin(now * 2.1) * 0.06); maw.scale.set(1, 1 + Math.sin(now * 6) * 0.35, 1); armA.rotation.set(0.35, 0, -0.75 + Math.sin(now * 3) * 0.06); armB.rotation.set(0.3, 0, 0.7 - Math.sin(now * 3) * 0.06); needle.visible = true; needle.position.set(-3.75, 4.35 + Math.sin(now * 3) * 0.1, -1.5); needle.rotation.set(0, 0, 0.12); fill(0.12); },
    act(u, s) {
      flap(s.now); const come = over(u, 0, 0.6), jab = over(u, 0.8, 0.95) * (1 - over(u, 2.6, 2.9)), drain = over(u, 1.1, 2.6), give = over(u, 3.35, 3.8) * (1 - over(u, 4, 4.4)), nice = over(u, 2.8, 3), slap = hop(u, 2.75, 3.15);
      all.position.set(0, Math.sin(u * 6) * 0.06, mix(6, 1.2, come)); head.rotation.set(0.35, -0.12 + Math.sin(u * 3) * 0.1, Math.sin(u * 4) * 0.08 + nice * 0.16); maw.scale.set(1 + nice * 0.15, 1 + Math.sin(u * 13) * 0.4 * (1 - drain * 0.6), 1);
      // The needle comes in from the left of the screen, into the bit you sit on.
      const nx = mix(5, mix(2.95, 2.45, jab), come); needle.visible = u < 3.3; needle.position.set(nx + over(u, 2.7, 3.2) * 4, 2.6 + (1 - jab) * 0.5, -2.35); needle.rotation.set(0, 0, -1.15); fill(drain); armB.rotation.set(1.05, 0, 0.35 + (1 - come) * 0.6); armA.rotation.set(0.4 + slap * 1.05 + give * 1.05, 0, -0.55 + (slap + give) * 0.75);
      const thin = 1 - drain * 0.52, fall = over(u, 4.55, 4.95), sway = Math.sin(u * 5) * 0.07 * over(u, 3, 3.4) * (1 - fall); s.stand(); arms(s.h, jab && u < 1.6 ? 2.5 : 0.5 - drain * 0.3, 1, jab && u < 1.6 ? Math.sin(u * 30) * 0.25 : 0); if (u > 3.75) s.h.arms[1].rotation.set(1.35, 0, 0.1); if (u < 0.8) arms(s.h, 2.2, 1, Math.sin(u * 28) * 0.4);
      s.h.head.rotation.x = -drain * 0.2; const pale = 1.75 + drain * 1.6; s.skin.color.setRGB(pale, pale, pale * 1.05); put(s, 0, hop(u, 0.86, 1.2) * 0.7, -2.6); s.h.root.scale.set(1.12 * thin, 1.12 + drain * 0.05, 1.12 * thin); s.h.root.rotation.set(fall * H * 0.97, 0, sway); // stiff as a board, backwards
      const st = u > 2.98; sticker.visible = st; if (st) { const k = boing(u, 2.98); sticker.scale.setScalar(Math.max(0.01, k * 0.72)); const up = 1.62; sticker.position.set(Math.sin(-sway) * up, Math.cos(fall * H) * up + 0.55 * fall, -2.6 + Math.sin(fall * H) * up - 0.62 * (1 - fall)); sticker.rotation.set(fall * H * 0.97, 0, 0.14 + sway); }
      const bk = u > 3.4; biscuit.visible = bk; if (bk) { const g = over(u, 3.4, 3.8); biscuit.position.set(mix(-1.6, 1.05, g), mix(3.4, 1.75, g) * (1 - fall) + fall * 0.3 + hop(u, 4.9, 5.3) * 0.5, mix(-2, -3.55, g)); biscuit.rotation.set(fall * H, 0, u * 0.4); biscuit.scale.setScalar(1); } if (u > 4.95 && u < 5.02) s.bump(0.35);
    },
  };
}

/* ------------------------------ The Heresy Inspector ------------------------------ */
function heresy(): Beast {
  const stone = mat(0x8d8797, { rough: 0.85, metal: 0, wear: 0.3 }), stone2 = mat(0x5d586b, { rough: 0.85, metal: 0, wear: 0.3 }), slate = mat(0x2f3a55, { rough: 0.6 }), black = mat(0x221a24, { rough: 0.7 }), ember = mat(0xff7a1e, { glow: 1.1 }), brass = mat(C.brass), glass = [0xe0353b, 0x2f8fe0, 0xf2b61e, 0x35b56a].map((c) => mat(c, { glow: 0.55, rough: 0.2, wear: 0 })), wax = mat(0xb3123f), body = new T.Group(), props = new T.Group();
  const arch = (w: number, h: number, d: number) => { const s = new T.Shape(); s.moveTo(-w, 0); s.lineTo(-w, h * 0.55); s.quadraticCurveTo(-w, h * 0.85, 0, h); s.quadraticCurveTo(w, h * 0.85, w, h * 0.55); s.lineTo(w, 0); s.closePath(); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }); };
  const church = model([[box, stone, 0, 4.1, 1.5, 3.7, 3.7, 3.2], [roof, slate, 0, 7.05, 1.5, 4.1, 2.3, 3.6], [box, stone2, 0, 2.25, 1.5, 4.2, 0.35, 3.6], [arch(1.02, 2.7, 0.2), stone2, 0, 2.4, -0.28], [arch(0.8, 2.35, 0.2), ember, 0, 2.42, -0.36], ...Array.from({ length: 5 }, (_, i): Spec => [cone, INK, (i - 2) * 0.32, 4.2 - Math.abs(i - 2) * 0.22, -0.45, 0.2, 0.9, 0.16, Math.PI]), ...Array.from({ length: 4 }, (_, i): Spec => [cone, INK, (i - 1.5) * 0.34, 2.72, -0.45, 0.2, 0.6, 0.16]), [hoop, stone2, 0, 5.75, -0.2, 0.72, 0.72, 0.8], ...Array.from({ length: 8 }, (_, i): Spec => [ball, glass[i % 4], Math.cos((i * Math.PI) / 4) * 0.42, 5.75 + Math.sin((i * Math.PI) / 4) * 0.42, -0.22, 0.32, 0.32, 0.12]), [ball, glass[2], 0, 5.75, -0.24, 0.34, 0.34, 0.14],
    ...pair((s): Spec[] => [[box, stone, s * 2.1, 4.6, 0.7, 1.05, 4.9, 1.05], [box, stone2, s * 2.1, 6.95, 0.7, 1.3, 0.24, 1.3], [roof, slate, s * 2.1, 8.25, 0.7, 1.25, 2.5, 1.25], [ball, brass, s * 2.1, 9.55, 0.7, 0.3, 0.3, 0.3], [arch(0.24, 1.1, 0.1), ember, s * 2.1, 5.2, 0.12], [arch(0.24, 1.1, 0.1), ember, s * 2.1, 3.3, 0.12], [drum, brass, s * 2.75, 3.6, 2.2, 0.3, 3.2, 0.3]])]);
  // He is on a little balcony over the door, so that everyone has to look up.
  const man = place(model([[drum, wax, 0, -0.35, 0.1, 2, 0.5, 1.5], [hoop, brass, 0, -0.08, 0.1, 0.98, 0.72, 0.6, H], [cone, black, 0, 0.42, 0, 1.15, 1.5, 0.95], [ball, mat(C.face), 0, 1.12, -0.05, 0.62, 0.62, 0.6], [slab(0.62, 0.34, 0.3, 0.06), black, 0, 0.86, -0.05], [cone, mat(C.face), 0, 1.08, -0.45, 0.17, 0.4, 0.17, -H], ...pair((s): Spec[] => [[pip, WHITE, s * 0.14, 1.2, -0.32, 0.17, 0.17, 0.08], [pip, INK, s * 0.13, 1.19, -0.37, 0.08, 0.1, 0.05], [slab(0.24, 0.07, 0.07, 0.02), INK, s * 0.15, 1.31, -0.35, 1, 1, 1, 0, 0, s * 0.4], [cone, INK, s * 0.17, 0.98, -0.36, 0.09, 0.32, 0.07, 0, 0, s * 1.9]]),
    [drum, black, 0, 1.45, 0, 2.7, 0.12, 2.1], [new T.CylinderGeometry(0.42, 0.56, 1.7, 20), black, 0, 2.3, 0.05], [new T.CylinderGeometry(0.53, 0.57, 0.3, 20), wax, 0, 1.68, 0.03], [slab(0.44, 0.44, 0.1, 0.05), brass, 0, 1.7, -0.56], [slab(0.24, 0.24, 0.12, 0.03), black, 0, 1.7, -0.58]]), 0, 6.35, -0.75);
  const shout = model([[drum, black, 0, 0.3, 0, 0.2, 0.75, 0.2], [cone, wax, 0, 0.85, -0.3, 0.62, 0.75, 0.62, H]]); man.add(place(shout, -0.62, 0.45, -0.1));
  const leg = (s: number) => place(model([[ball, brass, 0, 0, 0, 1, 1, 1], [box, stone2, 0, -0.75, -0.3, 0.75, 1.3, 0.8, -0.35], [ball, brass, 0, -1.3, -0.5, 0.75, 0.75, 0.75], [box, stone2, s * 0.05, -1.85, -0.35, 0.95, 0.55, 1.6]]), s * 1.4, 2.1, 1.2), legs = [leg(-1), leg(1)];
  const stamp = model([[ball, wax, 0, 2.5, 0, 1.05, 1.05, 1.05], [drum, brass, 0, 1.6, 0, 0.42, 1.5, 0.42], [slab(2.5, 0.65, 1.7, 0.14), brass, 0, 0.62, 0], [slab(2.6, 0.26, 1.8, 0.06), wax, 0, 0.16, 0]]), all = group(church, man, ...legs); body.add(all, stamp);
  const mark = sign('HERESY', 1.9, 0.72, '#d3122e', 'rgba(255,243,214,.94)'), steel = mat(0x7f9a86, { rough: 0.4, metal: 0.3 }), steel2 = mat(0x5f7a68, { rough: 0.4, metal: 0.3 });
  const cab = model([[slab(2.7, 5.2, 2.1, 0.08), steel, 0, 2.6, 0], ...[0.85, 2.15].flatMap((y): Spec[] => [[slab(2.4, 1.15, 0.12, 0.05), steel2, 0, y, -1.07], [slab(0.8, 0.13, 0.16, 0.04), brass, 0, y + 0.15, -1.18]]), [slab(2.4, 1.75, 0.06, 0.03), INK, 0, 3.8, -1.04]]);
  const drawer = model([[slab(2.4, 1.75, 0.14, 0.05), steel2, 0, 0, -1], [slab(0.8, 0.15, 0.18, 0.04), brass, 0, -0.35, -1.14], [box, steel, 0, -0.75, 0, 2.2, 0.1, 1.9], [box, steel, -1.1, -0.3, 0, 0.1, 0.9, 1.9], [box, steel, 1.1, -0.3, 0, 0.1, 0.9, 1.9]]), label = place(sign('H', 0.9, 0.7, '#2a1420', '#fff3d6'), 0, 0.3, -1.12); drawer.add(label);
  const files = new T.Group(); files.add(cab, drawer); const done = sign('FILED', 2.2, 0.85, '#1f7d3a', 'rgba(255,243,214,.94)'); props.add(mark, files, done);
  return {
    body, props, floor: 0x6d4a52, sky: 0x3b2358, title: [1.12, -0.4, 5.5], shot: { w: 7.2, h: 10.2, y: 4.5 },
    idle(now) { const st = now * 4; legs.forEach((l, i) => { l.position.y = 2.1 + Math.max(0, Math.sin(st + i * Math.PI)) * 0.4; }); all.position.set(0, Math.abs(Math.sin(st)) * 0.12, 0); all.rotation.z = Math.sin(st) * 0.025; man.rotation.set(0, Math.sin(now * 2.3) * 0.35, 0); man.position.y = 6.35 + Math.abs(Math.sin(now * 7)) * 0.12; shout.rotation.x = Math.sin(now * 8) * 0.1; stamp.visible = true; stamp.position.set(-3.3, 5 + Math.sin(now * 2) * 0.3, -0.6); stamp.rotation.set(0, 0, -0.15); },
    act(u, s) {
      const come = over(u, 0, 0.5); legs.forEach((l, i) => { l.position.y = 2.1 + Math.max(0, Math.sin(u * 14 + i * Math.PI)) * 0.5 * (1 - come); }); all.position.set(0, 0, mix(8, 2.6, come)); all.rotation.z = 0; man.rotation.set(0.25, Math.sin(u * 6) * 0.2, 0); man.position.y = 6.35 + Math.abs(Math.sin(u * 11)) * 0.2; shout.rotation.x = Math.sin(u * 16) * 0.15;
      const down = u < 0.9 ? over(u, 0.74, 0.9) : 1 - over(u, 1.15, 1.6), flat = u > 0.88 ? (u < 1.2 ? 1 : 1 - boing(u, 1.2)) : 0; stamp.visible = u < 2.2; stamp.position.set(0, mix(5.6 + over(u, 1.6, 2.1) * 6, 0.3, down), -2.7); stamp.rotation.set(0, 0, (1 - down) * Math.sin(u * 9) * 0.08); if (u > 0.9 && u < 0.96) s.bump(1);
      // The cabinet rolls in from the right of the screen and opens the top drawer.
      const roll = ease(unit((u - 2.0) / 0.6)), open = over(u, 2.6, 2.9) * (1 - over(u, 3.75, 3.92)), jump = over(u, 3.05, 3.6), shut = hop(u, 3.9, 4.1); files.visible = u > 2; files.position.set(mix(-7, -1.75, roll), 0, -1.6); files.rotation.z = shut * 0.06; drawer.position.set(0, 3.8, -open * 1.75);
      s.stand(); if (u < 0.88) arms(s.h, 2.4, 1, Math.sin(u * 26) * 0.35); else arms(s.h, u < 3 ? 0.5 : 2.6, 1, u < 3 ? 0 : Math.sin(u * 24) * 0.3); s.h.head.rotation.y = u > 1.5 && u < 3 ? Math.sin(u * 6) * 0.35 : 0;
      const start = 0.95 * over(u, 2, 2.5); put(s, mix(start, -1.75, jump), jump * 3.1 + hop(u, 3.05, 3.6) * 2.4, mix(-2.7, -2.7, jump)); s.h.root.scale.set(1.05 * (1 + flat * 0.9), 1.05 * Math.max(0.1, 1 - flat * 0.88), 1.05 * (1 + flat * 0.5)); if (jump >= 1) { s.h.root.position.set(-1.75, 2.7 - over(u, 3.6, 3.85) * 0.5, -2.45 + (1 - open) * 1.6); s.h.root.visible = u < 3.86; }
      const y = s.h.root.position.y; mark.visible = u > 1.18 && s.h.root.visible; mark.position.set(s.h.root.position.x, y + 1.62 * s.h.root.scale.y, s.h.root.position.z - 0.75); mark.rotation.z = 0.16;
      const d = boing(u, 4.1); done.visible = d > 0; done.position.set(-1.75, 2.75, -2.95); done.rotation.z = -0.18; done.scale.setScalar(Math.max(0.01, d));
    },
  };
}

/* ------------------------------ The Whole WAAAGH ------------------------------ */
const ORC = mat(C.orc, { soft: 0.3 }), ORC2 = mat(0x3f7a26, { soft: 0.3 });
const orc = () => kit([[pip, mat(0x5a3a22), 0, 0.3, 0, 0.72, 0.7, 0.56], [pip, ORC, 0, 0.78, -0.06, 0.66, 0.58, 0.6], [pip, ORC2, 0, 0.62, -0.24, 0.6, 0.34, 0.4], [brick, mat(0x2a0d0d), 0, 0.62, -0.42, 0.36, 0.13, 0.06], ...pair((s): Spec[] => [[cone, TOOTH, s * 0.14, 0.7, -0.45, 0.09, 0.2, 0.09], [pip, mat(0xffe34a, { glow: 0.5 }), s * 0.13, 0.86, -0.33, 0.13, 0.12, 0.08], [cone, ORC, s * 0.42, 0.86, 0, 0.16, 0.34, 0.1, 0, 0, s * -1.4], [rod, ORC, s * 0.46, 0.68, -0.05, 0.2, 0.72, 0.2, 0, 0, s * -0.55], [pip, ORC, s * 0.66, 1.02, -0.05, 0.3, 0.3, 0.3]])]);
function waaagh(): Beast {
  const paint = mat(0xd9241c, { rough: 0.35, metal: 0.3, wear: 0.5 }), body = new T.Group(), props = new T.Group(), bars: Spec[] = [];
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.42; bars.push([box, paint, x, 2.3, -2.25, 0.08, 1.9, 0.08], [box, paint, x, 2.6, 2.25, 0.08, 2.5, 0.08]); } for (let i = 0; i < 10; i++) for (const s of [-1, 1]) bars.push([box, paint, s * 1.72, 2.4, (i - 4.5) * 0.48, 0.08, 2.1, 0.08]);
  for (const y of [1.4, 1.95, 2.5, 3.1]) bars.push([box, paint, 0, y, -2.25, 3.5, y > 3 ? 0.2 : 0.09, y > 3 ? 0.2 : 0.09], ...pair((s): Spec[] => [[box, paint, s * 1.72, y + (y > 3 ? 0.2 : 0), 0, y > 3 ? 0.2 : 0.09, y > 3 ? 0.2 : 0.09, 4.6]]));
  const cart = model([...bars, [box, paint, 0, 1.3, 0, 3.4, 0.14, 4.5], [box, STEEL, 0, 0.85, 0, 2.6, 0.16, 4], [drum, mat(0xffc22e), 0, 4.1, 2.7, 0.3, 3.5, 0.3, 0, 0, H], ...pair((s): Spec[] => [[box, STEEL, s * 1.55, 3.7, 2.5, 0.16, 1.1, 0.16, 0.4], [box, STEEL, s * 1.2, 1.05, -1.8, 0.16, 0.7, 0.16], [box, STEEL, s * 1.2, 1.05, 1.8, 0.16, 0.7, 0.16]]), ...Array.from({ length: 7 }, (_, i): Spec => [cone, TOOTH, (i - 3) * 0.48, 1.4, -2.5, 0.36, 0.9, 0.3, -0.5])]);
  const wheels = [[-1.2, -1.8], [1.2, -1.8], [-1.2, 1.8], [1.2, 1.8]].map(([x, z]) => place(model([[drum, INK, 0, 0, 0, 1, 0.36, 1, 0, 0, H], [drum, mat(0xffc22e), 0, 0, 0, 0.46, 0.4, 0.46, 0, 0, H], [box, STEEL, 0, 0, 0, 0.42, 0.7, 0.1]]), x, 0.5, z));
  const spots: { x: number; y: number; z: number; r: number; p: number }[] = []; for (let l = 0; l < 6; l++) { const n = 5 - Math.floor(l * 0.75); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (l < 1 || i % (n - 1 || 1) === 0 || j === 0 || l > 4) spots.push({ x: (i - (n - 1) / 2) * 0.72 + Math.sin(l * 5 + j) * 0.12, y: 1.7 + l * 0.88, z: (j - (n - 1) / 2) * 0.86 + Math.cos(l * 3 + i) * 0.12, r: Math.sin(i * 7 + j * 3 + l) * 0.6, p: (i * 0.37 + j * 0.61 + l * 0.23) % 1 }); }
  const gang = new T.InstancedMesh(partsOf(orc()), mat(0xffffff), spots.length); gang.frustumCulled = false; gang.instanceMatrix.setUsage(T.DynamicDrawUsage); spots.forEach((o, i) => gang.setColorAt(i, new T.Color().setRGB(0.8 + o.p * 0.5, 0.85 + o.p * 0.35, 0.8)));
  const flag = place(group(model([[rod, STEEL, 0, 1.2, 0, 0.14, 3.4, 0.14]]), place(sign('WAAAGH!', 2.7, 1.05, '#fff3d6', '#d9241c', '#fff3d6'), 0, 2.4, -0.12)), 0, 6.2, 0.4), all = group(cart, ...wheels, gang, flag); body.add(all);
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), z = new T.Vector3();
  /** They bounce. When it matters, they stop and look down. */
  const jig = (now: number, wild: number, down: number, turn = 0) => { spots.forEach((o, i) => { const j = Math.abs(Math.sin(now * (7 + o.p * 4) + o.p * 9)) * wild; gang.setMatrixAt(i, m.compose(p.set(o.x, o.y + j * 0.3, o.z), q.setFromEuler(e.set(-down * 0.5, o.r * (1 - down) + turn, Math.sin(now * 9 + i) * 0.18 * wild)), z.set(1.12, 1.12 + j * 0.1, 1.12))); }); gang.instanceMatrix.needsUpdate = true; };
  const rock = mat(0xa8683c, { rough: 0.95, wear: 0 }), cliff = model([[box, mat(0xd99a55, { rough: 0.95, wear: 0 }), 7.4, -0.3, 0, 16, 0.6, 8], [box, rock, 7.6, -5.2, 0, 15.4, 9.4, 7], ...Array.from({ length: 6 }, (_, i): Spec => [ball, rock, -0.1 + Math.sin(i * 3) * 0.3, -1.4 - i * 1.3, -3.2 + ((i * 1.7) % 3), 1.5, 1.8, 2.4])]), board = place(group(model([[box, mat(0x8a5a30), 0, 0.75, 0.05, 0.16, 1.5, 0.12]]), place(sign('CLIFF', 1.7, 0.8, '#2a1420', '#ffd23f'), 0, 1.6, -0.05)), 1, 0, 2.6); board.scale.setScalar(1.7);
  const puff = Array.from({ length: 9 }, (_, i) => { const o = part(ball, new T.MeshBasicMaterial({ color: 0xf0ddba, transparent: true, depthWrite: false }), 0, 0, 0); o.userData.i = i; return o; }), oops = sign('!', 0.8, 1.1, '#fff3d6', '#d9241c', '#fff3d6'); props.add(cliff, board, oops, ...puff);
  return {
    body, props, floor: -1, sky: 0xc7642a, title: [1.15, -0.4, 6], shot: { w: 9.6, h: 11, y: 2.6, x: -2 },
    idle(now) { jig(now, 1, 0); flag.rotation.y = 0; all.visible = true; all.position.set(Math.sin(now * 3.1) * 0.12, 0, 0); all.rotation.set(0, Math.sin(now * 2.3) * 0.08, Math.sin(now * 9) * 0.02); for (const w of wheels) w.rotation.x = -now * 9; flag.rotation.z = Math.sin(now * 5) * 0.08; },
    act(u, s) {
      // Side on: from the left of the screen (+x) to the right, where the ground stops.
      const x = u < 1.05 ? mix(9.5, 3.6, u / 1.05) : u < 2.3 ? mix(3.6, -2.7, over(u, 1.05, 2.3)) : -2.7 - over(u, 2.3, 2.6) * 0.15, hang = over(u, 2.3, 2.55), drop = Math.max(0, u - 3.1), y = -drop * drop * 26, tip = Math.min(1, drop * 2) * 0.35; jig(s.now, u < 2.3 ? 1 : u < 3.1 ? 0.04 : 1, u > 2.4 && u < 3.1 ? 1 : 0, -1.15); flag.rotation.y = -H;
      all.position.set(x, y + Math.abs(Math.sin(u * 23)) * 0.08 * (1 - hang), 0); all.rotation.set(0, H, 0); all.rotation.z = tip; for (const w of wheels) w.rotation.x = -u * 14; flag.rotation.z = Math.sin(u * 7) * 0.1 * (1 - hang); all.visible = u < 4;
      const got = over(u, 1.0, 1.3); if (u < 1.0) { s.run(20, 1); put(s, mix(0.8, 0.2, u), 0, -0.4, H, 1.15); } else { s.stand(); const wave = u > 2.4 && u < 3.1 ? 0 : Math.sin(u * 25) * 0.35; arms(s.h, u > 2.4 && u < 3.1 ? 1.2 : 2.6, 1, wave); put(s, mix(0.2, x - 2.2, got), y + got * 1.9 + hop(u, 1.0, 1.35) * 2, mix(-0.4, -1.9, got), mix(H, 0.15, got), 1.15); if (u > 2.4 && u < 3.1) s.h.head.rotation.x = u > 2.75 ? -0.1 : -0.55; s.h.root.visible = u < 4; }
      const w = boing(u, 2.5); oops.visible = w > 0 && u < 3.12; oops.position.set(s.h.root.position.x, s.h.root.position.y + 3.4, -2); oops.scale.setScalar(Math.max(0.01, w));
      for (const o of puff) { const i = o.userData.i as number, k = unit((u - 4 - i * 0.03) / 1.2); o.visible = k > 0 && k < 1; o.position.set(-3.6 + Math.cos(i * 2.4) * k * 2.6, -2.6 + Math.abs(Math.sin(i * 2.4)) * k * 2.4 + k, -1 - k); o.scale.setScalar(0.7 + ease(k) * 2.2); (o.material as T.MeshBasicMaterial).opacity = 0.85 * (1 - k); } if (u > 4 && u < 4.08) s.bump(1);
      s.helmet.visible = u > 4.15; if (u > 4.15) { const f = u - 4.15, k = Math.min(f, 1.05); s.helmet.position.set(-3.6 + k * 4.4, -3.4 + 11.5 * k - 7.7 * k * k, -2.6); s.helmet.rotation.set(0, 0, k * 11); s.helmet.scale.setScalar(1.4); }
    },
  };
}

const MAKERS: Record<Hunter, () => Beast> = { gulp, dad, pile, blood, heresy, waaagh };
export const makeBeast = (who: Hunter) => MAKERS[who]();

/* ------------------------------ Round the edges of the screen ------------------------------ */
const oval = () => 1, spread = (i: number, n: number) => ({ a: (i / n) * Math.PI * 2 + 0.1, k: i % 2 ? 1 : 0.7, tilt: 0 });
/** Two hands' worth of fingers on each side, and gaps in between. */
const grip = (per: number) => (i: number, n: number) => { const hands = n / per, h = Math.floor(i / per), f = i % per; return { a: ((h + 0.5) / hands) * Math.PI * 2 + (f - (per - 1) / 2) * 0.17, k: [0.85, 1, 0.97, 0.8, 0.7][f], tilt: (f - (per - 1) / 2) * -0.06 }; };
const wild = (i: number, n: number) => ({ a: (i / n) * Math.PI * 2 + Math.sin(i * 5.3) * 0.08, k: 0.72 + ((i * 7) % 5) * 0.09, tilt: Math.sin(i * 3.1) * 0.55 });
const RIMS: Record<Hunter, () => Rim> = {
  gulp: () => ({ color: C.gum, lump: 1, geo: partsOf(kit([[new T.ConeGeometry(0.5, 1, 12, 3), mat(0xd8c79a, { rough: 0.25, soft: 0.3, wear: 0 }), 0, 0, 0]])), n: 22, wide: 0.42, long: 1, poke: 0.42, shape: oval, at: spread }),
  // His seat, and his fingers on it.
  dad: () => ({ color: 0xffb21c, lump: 0.25, geo: partsOf(kit([[ball, BONE, 0, 0.36, 0, 0.7, 0.3, 0.7], [rod, BONE, 0, 0.12, 0, 0.42, 0.42, 0.42], [ball, BONE, 0, -0.1, 0, 0.72, 0.24, 0.72], [rod, BONE, 0, -0.33, 0, 0.46, 0.4, 0.46]])), n: 24, wide: 0.3, long: 1.35, poke: 0.38, shape: oval, at: grip(4) }),
  pile: () => ({ color: 0x9aa0a8, lump: 1.5, geo: partsOf(mini()).clone().scale(0.85, 0.85, 0.85).translate(0, -0.45, 0), n: 30, wide: 0.85, long: 0.9, poke: 0.3, shape: (a) => 1 - Math.max(0, -Math.sin(a)) * 0.12, at: wild }),
  blood: () => ({ color: 0xe32a24, lump: 0.8, geo: partsOf(kit([[ball, mat(0xc4201c, { soft: 0.3 }), 0, -0.3, 0, 0.9, 0.5, 0.9], [ball, mat(0xc4201c, { soft: 0.3 }), 0, 0, 0, 0.74, 0.4, 0.74], [cone, mat(0x2b1a18, { rough: 0.3 }), 0, 0.32, 0, 0.5, 0.5, 0.5]])), n: 20, wide: 0.32, long: 1.1, poke: 0.4, shape: oval, at: grip(4) }),
  // The church door, with paperwork blowing in.
  heresy: () => ({ color: 0xa79db4, lump: 0.9, geo: partsOf(kit([[slab(1, 1.3, 0.05, 0.02), mat(C.paper), 0, 0, 0], ...Array.from({ length: 4 }, (_, i): Spec => [brick, INK, -0.05, 0.42 - i * 0.17, 0.04, 0.68, 0.05, 0.02]), [drum, mat(0xc40f2c), 0.2, -0.36, 0.05, 0.42, 0.06, 0.42, H]])), n: 22, wide: 0.62, long: 0.68, poke: 0.3, shape: (a) => { const s = Math.sin(a), c = Math.abs(Math.cos(a)); return s > 0 ? 0.94 + 0.16 * s ** 4 - c * s * 0.14 : 0.98 + c * -s * 0.16; }, at: wild }),
  waaagh: () => ({ color: 0x6cb83e, lump: 1.1, geo: partsOf(kit([[drum, ORC, 0, -0.35, 0, 0.62, 0.6, 0.62], [ball, ORC, 0, 0.12, 0, 0.98, 0.72, 0.9], ...Array.from({ length: 4 }, (_, i): Spec => [pip, ORC2, (i - 1.5) * 0.23, 0.36, 0.24, 0.26, 0.32, 0.36]), [rod, mat(0xd9241c), 0, -0.3, 0, 0.72, 0.16, 0.72]])), n: 20, wide: 0.62, long: 0.95, poke: 0.36, shape: (a) => 1 + Math.sin(a * 7) * 0.02, at: wild }),
};
export const makeRim = (who: Hunter) => RIMS[who]();
