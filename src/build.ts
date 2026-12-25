// Building blocks shared by everything that is modelled in code.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Surf, bake, bevelled, outline, shade, type Finish } from './surface';
import { forged, keyOf, note, type Raw } from './forge';

export const C = {
  space: 0x24122e, floor: 0x46616b, floor2: 0x3d5660, line: 0xf0dfc0, wall: 0xf0dfc0, pillar: 0xef6f57,
  suit: 0x1b4bb8, suitDark: 0x10296b, joint: 0x23263a, trim: 0xf4ead2, hot: 0xff8a00, lamp: 0x6ff2e4, face: 0xe0a283,
  gum: 0xe0457b, throat: 0x5e0f35, tooth: 0xfff3d6, worm: 0xc23a78,
  vend: 0xd8322b, paper: 0xfff6e0, snot: 0x9bd32f, beam: 0x5dff7a, robot: 0x4a4f63, red: 0xe5261f, steel: 0xb9c2cf, brass: 0xf0b850, old: 0x8fa36b, pod: 0xf4ead2, orc: 0x5fa83a, biter: 0xff5a36,
};
export const mat = (color: number, finish?: Partial<Finish>) => new Surf(color, finish);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const ease = (k: number) => 1 - (1 - k) ** 3;
export const unit = (v: number) => Math.max(0, Math.min(1, v));

export const box = new T.BoxGeometry(1, 1, 1);
export const ball = new T.SphereGeometry(0.5, 24, 16);
export function part(g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) {
  const p = new T.Mesh(g, m); p.position.set(x, y, z); p.scale.set(sx, sy, sz); return p;
}

export const painted = new Surf(0xffffff);
export const size = new T.Vector3();
/** One part, ready for baking. Boxes get edges worth looking at. */
export function piece(o: T.Mesh, matrix: T.Matrix4) {
  const m = o.material as Surf; let geo = o.geometry as T.BufferGeometry;
  if (geo === box) { size.copy(o.scale); geo = bevelled(size.x, size.y, size.z); matrix.multiply(new T.Matrix4().makeScale(1 / size.x, 1 / size.y, 1 / size.z)); }
  // Nobody can count the sides on something small, so it gets fewer.
  const wide = Math.max(o.scale.x, o.scale.y, o.scale.z); if ((geo === ball || geo === bead) && wide < 0.24) geo = pip; else if (geo === ball && wide < 0.7) geo = bead; else if (geo === drum && Math.max(o.scale.x, o.scale.z) < 0.3) geo = rod;
  return { geo, matrix, color: m.color, finish: m.finish };
}
/** Squashes a group of plain parts into one mesh, so it costs one draw call, and gives it a shadow. */
export function fuse<G extends T.Group>(g: G): G {
  g.updateMatrixWorld(true); const back = g.matrixWorld.clone().invert(), old: T.Mesh[] = [];
  g.traverse((o) => { if (o instanceof T.Mesh && !(o.material as T.Material).transparent) old.push(o); });
  const raw: Raw[] = old.map((o) => { const m = o.material as Surf; return { geo: o.geometry, matrix: back.clone().multiply(o.matrixWorld), color: m.color, finish: m.finish }; }), key = keyOf(raw); note(key, raw);
  const parts = old.map((o) => piece(o, back.clone().multiply(o.matrixWorld))), flat = outline(parts); for (const o of old) o.removeFromParent();
  g.add(new T.Mesh(forged(key) ?? bake(parts), painted)); if (flat) { const dark = new T.Mesh(flat, shade); dark.name = 'shade'; dark.renderOrder = -1; dark.frustumCulled = false; g.add(dark); } return g;
}
/** A single shape in one finish, for things drawn many times over. */
export function solid(geo: T.BufferGeometry, finish: Partial<Finish>, hex = 0xffffff) { const parts: Raw[] = [{ geo, matrix: new T.Matrix4(), color: new T.Color(hex), finish: mat(hex, finish).finish }], key = keyOf(parts); note(key, parts); return forged(key) ?? bake(parts); }
export const partsOf = (g: T.Group) => (fuse(g).children[0] as T.Mesh).geometry;

export const slab = (w: number, h: number, d: number, r = 0.06) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2, h / 2, d / 2));
export const drum = new T.CylinderGeometry(0.5, 0.5, 1, 20), card = new T.PlaneGeometry(1, 1), pip = new T.SphereGeometry(0.5, 8, 6), rod = new T.CylinderGeometry(0.5, 0.5, 1, 9);

export const bead = new T.SphereGeometry(0.5, 14, 9); // coarser than the hero: many are on screen at once
