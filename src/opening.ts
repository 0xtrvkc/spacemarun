// The one shot between picking a class and running: from the line-up to his face, round him, and back to where the game is played.
import * as T from 'three';
import { mix, unit } from './build';

/** Seconds. LIGHTS: the power comes back and they are standing on the track. TURN: he sees what is behind him. */
export const OPENING = 3.5, LIGHTS = 1.02, ROAR = 1.3, TURN = 1.72;
const GO = TURN + 0.12, FULL = OPENING - 0.55;
export const smooth = (k: number) => { k = unit(k); return k * k * (3 - 2 * k); };
/** How far he still is from where the run begins, in metres, so that he arrives there at full speed on the last frame. */
export function runUp(t: number, speed: number) { const w = unit((t - GO) / (FULL - GO)); return t >= FULL ? speed * (OPENING - t) : speed * (OPENING - FULL + ((FULL - GO) / 2) * (1 - w * w)); }
/** How fast his legs are going, from 0 to 1. */
export const pacing = (t: number) => unit((t - GO) / (FULL - GO));

/** Where the camera is, what it looks at and how wide it sees, at one moment. */
export interface Shot { t: number; at: T.Vector3; to: T.Vector3; fov: number }
/** The path of the camera, seen from where he stands. side: which way round him it goes. */
export function path(from: Shot, end: Shot, side: number, portrait: boolean): Shot[] {
  const s = (t: number, x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number): Shot => ({ t, at: new T.Vector3(x * side, y, z), to: new T.Vector3(tx * side, ty, tz), fov }), far = portrait ? 1.12 : 1;
  return [from, s(LIGHTS, 0.35, 1.85, -3.1 * far, 0, 1.82, 0, 42), s(TURN - 0.05, 1.5, 1.3, -4.3 * far, -0.35, 2.05, 0.6, 52), s(2.32, 3.35, 1.5, -1.1, 0.1, 1.45, 0, portrait ? 68 : 56), s(2.85, 2.75, 2.7, 3.9, 0.1, 1.3, -2.2, mix(56, end.fov, 0.7)), { ...end, t: OPENING }];
}
const span = (a: number, b: number, c: number, ta: number, tb: number, tc: number) => { const l = (b - a) / (tb - ta), r = (c - b) / (tc - tb), k = (tb - ta) / (tc - ta); return mix(l, r, k); };
/** One number along the path: passes through every shot without ever changing speed abruptly, and stands still at both ends. */
export function along(shots: Shot[], t: number, of: (s: Shot) => number) {
  let i = 0; while (i < shots.length - 2 && t > shots[i + 1].t) i++; const a = shots[i], b = shots[i + 1], d = b.t - a.t, k = unit((t - a.t) / d), slope = (j: number) => (j <= 0 || j >= shots.length - 1 ? 0 : span(of(shots[j - 1]), of(shots[j]), of(shots[j + 1]), shots[j - 1].t, shots[j].t, shots[j + 1].t));
  const k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * of(a) + (k3 - 2 * k2 + k) * d * slope(i) + (3 * k2 - 2 * k3) * of(b) + (k3 - k2) * d * slope(i + 1);
}
