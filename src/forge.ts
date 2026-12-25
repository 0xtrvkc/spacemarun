// The sculpted models. Every model is still described in code, out of simple parts; tools/forge.py then
// takes those parts into Blender, rounds the edges, melts the fleshy ones together, works out the
// shadows in the corners, and packs the results into one file. A model that isn't in the file (it was
// changed since, or the browser is too old to unpack it) is simply built from its plain parts instead.
import * as T from 'three';
import pack from './scan/models.bin?url&inline';
import { GRAINS, TIMES, grainOf, type Finish } from './surface';

export interface Raw { geo: T.BufferGeometry; matrix: T.Matrix4; color: T.Color; finish: Finish }
interface Entry { v: number; i: number; lo: number[]; step: number; mats: number[][]; at: number }

const KNOWN = new Map<string, Entry>(), made = new Map<string, T.BufferGeometry>();
let bytes = new Uint8Array(0);

/** A name for a pile of parts. Browsers disagree about the last digit of a sine, so everything is rounded, a little off centre. */
export function keyOf(parts: Raw[]): string {
  let a = 2166136261, b = 5381; const eat = (x: number, k = 1) => { const n = Math.round(x * k + 0.137) | 0; a = Math.imul(a ^ n, 16777619); b = (Math.imul(b, 33) + n) | 0; };
  for (const { geo, matrix, color, finish } of parts) {
    const p = geo.getAttribute('position'), n = p.count; eat(n); for (const i of [0, n >> 2, n >> 1, (n * 3) >> 2, n - 1]) { eat(p.getX(i), 256); eat(p.getY(i), 256); eat(p.getZ(i), 256); }
    for (const e of matrix.elements) eat(e, 128); eat(color.getHex()); eat(finish.rough, 100); eat(finish.metal, 100); eat(finish.glow, 100); eat(finish.soft, 100); eat(finish.wear, 100); eat(finish.dirt, 100); eat(GRAINS.indexOf(grainOf(finish)));
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
/** Hands the parts to the sculpting tool, when it is watching. */
export function note(key: string, parts: Raw[]) {
  const seen = (globalThis as { forge?: Map<string, unknown> }).forge; if (!seen || seen.has(key)) return;
  seen.set(key, parts.map(({ geo, matrix, color, finish }) => {
    const p = (geo as unknown as { parameters?: { width: number; height: number; depth: number; radius?: number } }).parameters, box = geo.type === 'BoxGeometry' || geo.type === 'RoundedBoxGeometry';
    return { type: geo.type, box: box && p ? [p.width, p.height, p.depth, p.radius ?? 0] : null, pos: Array.from(geo.getAttribute('position').array), index: geo.index && Array.from(geo.index.array), matrix: matrix.elements.slice(), color: [color.r, color.g, color.b], finish: { ...finish, grain: GRAINS.indexOf(grainOf(finish)) } };
  }));
}

/** Opens the file of models. Must be done before the first one is asked for. */
export async function unpack() {
  if ((globalThis as { forge?: unknown }).forge || typeof DecompressionStream === 'undefined') return;
  try {
    const packed = Uint8Array.from(atob(pack.slice(pack.indexOf(',') + 1)), (c) => c.charCodeAt(0)); if (packed.length < 9) return;
    const all = new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), head = new DataView(all.buffer).getUint32(0, true);
    for (const [k, e] of Object.entries(JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + head))) as Record<string, Entry>)) KNOWN.set(k, e); bytes = all.subarray(4 + head);
  } catch { KNOWN.clear(); }
}
/** The sculpted version of these parts, if there is one. */
export function forged(key: string): T.BufferGeometry | null {
  const old = made.get(key); if (old) return old; const e = KNOWN.get(key); if (!e) return null;
  const { v, i, lo, step, mats } = e; let at = e.at;
  /** Numbers are stored as steps from the one before, low bytes first and then high bytes, because that packs smaller. */
  const run = (n: number) => { const o = new Int16Array(n); for (let k = 0, s = 0; k < n; k++) { const z = bytes[at + k] | (bytes[at + n + k] << 8); s = (s + ((z >>> 1) ^ -(z & 1))) | 0; o[k] = s; } at += n * 2; return o; };
  const raw = (n: number) => { const o = new Uint16Array(n); for (let k = 0; k < n; k++) o[k] = bytes[at + k] | (bytes[at + n + k] << 8); at += n * 2; return o; };
  const x = run(v), y = run(v), z = run(v), nx = run(v), ny = run(v), ix = raw(i), tag = bytes.subarray(at, at + v), ao = bytes.subarray(at + v, at + v * 2), edge = bytes.subarray(at + v * 2, at + v * 3), side = bytes.subarray(at + v * 3, at + v * 4), tint = bytes.subarray(at + v * 4, at + v * 7);
  const pos = new Float32Array(v * 3), nor = new Int16Array(v * 4), col = new Uint8Array(v * 4), surf = new Uint8Array(v * 4), wear = new Uint8Array(v * 4), uv = new Float32Array(v * 2), index = v > 65535 ? new Uint32Array(i) : new Uint16Array(i);
  for (let k = 0; k < v; k++) {
    const m = mats[tag[k]], p = [lo[0] + (x[k] & 65535) * step, lo[1] + (y[k] & 65535) * step, lo[2] + (z[k] & 65535) * step], times = TIMES[GRAINS[m[0]]], axis = side[k]; pos.set(p, k * 3);
    let a = nx[k] / 1020, b = ny[k] / 1020; const c = 1 - Math.abs(a) - Math.abs(b); if (c < 0) { const t = a; a = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); b = (1 - Math.abs(t)) * (b < 0 ? -1 : 1); } const l = 32767 / Math.hypot(a, b, c); nor[k * 4] = a * l; nor[k * 4 + 1] = b * l; nor[k * 4 + 2] = c * l;
    col[k * 4] = tint[k]; col[k * 4 + 1] = tint[v + k]; col[k * 4 + 2] = tint[v * 2 + k]; col[k * 4 + 3] = m[0]; surf.set([m[1], m[2], m[3], m[4]], k * 4); wear[k * 4] = ao[k]; wear[k * 4 + 1] = edge[k]; wear[k * 4 + 2] = axis === 0 ? 0 : 255; wear[k * 4 + 3] = m[5];
    uv[k * 2] = p[axis === 0 ? 2 : 0] * times + axis * 0.37; uv[k * 2 + 1] = p[axis === 1 ? 2 : 1] * times;
  }
  for (let k = 0, top = 0; k < i; k++) { const n = top - ix[k]; index[k] = n; if (n === top) top++; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); g.setAttribute('color', new T.BufferAttribute(col, 4, true)); g.setAttribute('aSurf', new T.BufferAttribute(surf, 4, true)); g.setAttribute('aWear', new T.BufferAttribute(wear, 4, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(index, 1)); g.userData.key = key; made.set(key, g); return g;
}
/** The same model for when it is far away, with less on it. */
export const far = (g: T.BufferGeometry) => forged(g.userData.key + '~') ?? g;
