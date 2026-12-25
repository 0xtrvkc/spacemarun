// The hole in the floor and the cave under it. The rock is real: photo scans from Poly Haven (CC0, free for
// anyone), Rock Face 03 and Gravelly Sand, shrunk to 512 pixels.
import * as T from 'three';
import { DROP, FALL, HOLE_LONG } from './sim';
import { AIR, RIB, cheapens, world } from './surface';
import rock from './scan/rock.webp?inline';
import rockN from './scan/rock_n.webp?inline';
import gravel from './scan/gravel.webp?inline';
import gravelN from './scan/gravel_n.webp?inline';

const load = (uri: string) => { const t = new T.TextureLoader().load(uri); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.NoColorSpace; t.anisotropy = 4; return t; };

const VERT = /* glsl */ `
attribute vec2 aLight; // daylight that gets in, and the shine of nearby crystals
uniform float uDist; varying vec3 vPos; varying vec3 vNor; varying vec2 vU; varying vec2 vL;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.0); vPos = p.xyz; vNor = normalize(mat3(modelMatrix) * normal);
  #ifdef FLOOR
    vU = vec2(p.x, p.z - uDist) * 0.227273; vL = vec2(0.0);
  #else
    vU = uv; vL = aLight;
  #endif
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMap, uBump, uPool; uniform vec3 uLamp, uSky, uFog; uniform float uRib, uRoof;
varying vec3 vPos; varying vec3 vNor; varying vec2 vU; varying vec2 vL;
float row(float z) { return abs(fract((z - uRib) * ${(1 / RIB).toFixed(6)} + 0.5) - 0.5) * ${RIB}.0; }
${AIR}
void main() {
  vec3 V = cameraPosition - vPos; float dist = length(V); V /= dist; float ground = vPos.y < -6.5 ? -${DROP}.0 : 0.0, high = vPos.y - ground;
  vec3 N = normalize(vNor), base = texture2D(uMap, vU).rgb; base *= base; base = mix(vec3(dot(base, vec3(0.35, 0.5, 0.15))), base, 0.55); float wet = 0.0;
  if (dot(N, V) < 0.0) N = -N;
  #ifndef LITE
    vec3 b = texture2D(uBump, vU).rgb * 2.0 - 1.0;
    #ifdef FLOOR
      N = normalize(vec3(b.x * 1.3, b.z, -b.y * 1.3));
      // Puddles, where the big shapes in the scan are lowest.
      wet = smoothstep(0.485, 0.45, texture2D(uPool, vU * 0.5 + 0.3, 3.0).r); N = normalize(mix(N, vec3(0.0, 1.0, 0.0), wet * 0.985)); base *= 1.0 - wet * 0.55;
    #else
      vec3 t = normalize(cross(vec3(0.0, 0.0, -1.0), N) + vec3(1e-4, 0.0, 0.0)); N = normalize(N * b.z + (t * b.x + cross(N, t) * b.y) * 1.7);
    #endif
  #endif
  // Lanterns overhead, daylight down the hole, crystals.
  float dz = row(vPos.z); vec2 up = vec2(-vPos.x * 0.55, max(0.4, uRoof - high)); float d2 = dot(up, up);
  float lamp = (clamp(dot(N.xy, up) * inversesqrt(d2), 0.0, 1.0) + 0.16) * 34.0 / (d2 + 7.0) / (1.0 + dz * dz * 0.16);
  vec3 c = base * (uLamp * lamp * 1.15 + uSky * (0.5 + 0.35 * N.y) + vec3(2.3, 2.2, 2.1) * vL.x * (0.25 + clamp(dot(N, vec3(-0.347, 0.78, 0.52)), 0.0, 1.0)) + vec3(1.5, 0.5, 3.2) * vL.y);
  #ifdef FLOOR
    float side = abs(vPos.x), line = min(abs(side - 1.1), abs(side - 3.3)), dash = (1.0 - smoothstep(0.05, 0.075, line)) * (1.0 - wet * 0.6); c = mix(c, vec3(0.8, 0.66, 0.4) * (lamp * 0.5 + 0.25), dash * 0.75);
    #ifndef LITE
      // The lanterns, upside down in the puddles.
      vec3 R = reflect(-V, N); R.y = max(R.y, 0.03); float t = (uRoof - high) / R.y, fr = 0.16 + 0.84 * exp2(-5.0 * max(V.y, 0.0));
      float bar = smoothstep(0.75, 0.0, row(vPos.z + R.z * t)) * smoothstep(3.6, 0.6, abs(vPos.x + R.x * t)) * exp(-t * 0.022);
      c += (uLamp * (bar * 5.0 + 0.3) + uSky * 0.8) * fr * wet;
    #endif
  #elif !defined(LITE)
    vec3 H = normalize(V + normalize(vec3(up, 0.0))); c += uLamp * lamp * pow(clamp(dot(N, H), 0.0, 1.0), 24.0) * 0.09;
  #endif
  gl_FragColor = vec4(airy(c * 0.5, uFog, uLamp, dist, high), 1.0);
}`;
const face = load(rock);
const stone = (map: T.Texture, bump: string, floor: boolean) => cheapens(new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide, defines: floor ? { FLOOR: '' } : {}, uniforms: { ...world, uMap: { value: map }, uPool: { value: face }, uBump: { value: load(bump) } } }));

/** Metres in from the edge of the hole, side, height. */
export const CRYSTALS: readonly [s: number, x: number, y: number, size: number][] = [[9, -7.6, 1, 2.2], [20, 7.4, 1.5, 2.6], [36, 4.5, 0.4, 1], [44, -4.5, 1.6, 0.8], [54, -4.5, 0.3, 1.2], [63, 4.6, 1.9, 0.8], [72, 4.5, 0.3, 1.1], [81, -4.6, 0.4, 0.9], [90, 4.5, 1.3, 0.8]];

/** Rock wrapped round the way down and the way out. Its floor is at y = 0 and the edge of the hole at z = 0. */
export function caveWalls() {
  // How wide and tall it is, by metres in: a cliff outside, a tall chamber, then a tunnel.
  const key: [s: number, w: number, top: number, day: number, rough: number][] = [[9, 40, 46, 1, 2.5], [4, 24, 34, 1, 2], [0.8, 11, 24, 1, 1], [0, 5.3, DROP + 7.6, 0.8, 0.15], [1.2, 7.6, DROP + 8.6, 0.55, 0.6], [4, 9.4, DROP + 9.4, 0.5, 1.3], [FALL - 3, 9.6, DROP + 8, 0.5, 1.3], [FALL + 0.5, 8.4, DROP + 5.5, 0.4, 0.9], [FALL + 1.6, 5.1, 6.9, 0.16, 0.4], [FALL + 9, 5.1, 6.5, 0, 0.55], [HOLE_LONG - 4, 5.1, 6.5, 0.03, 0.5], [HOLE_LONG, 5.0, 6.6, 0.5, 0.2]];
  const rings: typeof key = []; key.forEach((a, i) => { rings.push(a); const b = key[i + 1]; if (!b) return; const n = Math.floor(Math.max(Math.abs(b[0] - a[0]) / 1.5, Math.abs(b[1] - a[1]) / 2, Math.abs(b[2] - a[2]) / 2.4)); for (let k = 1; k < n; k++) rings.push(a.map((v, j) => v + ((b[j] - v) * k) / n) as (typeof key)[0]); });
  const N = 30, pos: number[] = [], light: number[] = [], ix: number[] = [];
  const bumpy = (x: number, y: number, z: number) => Math.sin(x * 0.9 + z * 0.55 + 1) * Math.sin(y * 0.8 - z * 0.7) * 0.5 + Math.sin(x * 1.9 - y * 1.6 + z * 1.3) * 0.28 + Math.sin(y * 2.9 + z * 2.3 + x) * Math.sin(z * 1.7 - x * 2.2) * 0.22;
  rings.forEach(([s, w, top, day, rough], r) => {
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI, c = Math.cos(a), h = Math.sin(a), p = 0.55; let x = -Math.sign(c) * Math.abs(c) ** p * w, y = h ** p * top; const push = (bumpy(x, y, s) + 0.35) * rough; x *= 1 + push / w; y *= 1 + (push / top) * 0.8;
      pos.push(x, y - 0.05, -s - bumpy(y, s, x) * Math.min(0.5, rough * 0.3));
      let shine = 0; for (const [cs, cx, cy, size] of CRYSTALS) shine += (size * 1.1) / (1 + ((x - cx) ** 2 + (y - cy) ** 2 + (s - cs) ** 2) * 0.9 / size); light.push(day, shine);
      if (r && i) { const q = r * (N + 1) + i, o = q - N - 1; ix.push(o - 1, o, q, o - 1, q, q - 1); }
    }
  });
  let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aLight', new T.Float32BufferAttribute(light, 2)); g.setIndex(ix); g.computeVertexNormals(); g = g.toNonIndexed();
  // The scan is laid on each triangle from the side it mostly faces, so it never stretches. On rock, nobody sees the joins.
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = new Float32Array(p.count * 2);
  for (let t = 0; t < p.count; t += 3) { const a = [0, 1, 2].map((k) => Math.abs(n.getComponent(t, k) + n.getComponent(t + 1, k) + n.getComponent(t + 2, k))), k = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2; for (let i = t; i < t + 3; i++) uv.set([(k === 0 ? p.getZ(i) : p.getX(i)) / 4.6 + k * 0.31, (k === 1 ? p.getZ(i) : p.getY(i)) / 4.6], i * 2); }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return new T.Mesh(g, stone(face, rockN, false));
}
/** Wet gravel, one metre long until it is stretched. */
export function caveFloor() { const g = new T.PlaneGeometry(22, 1); g.rotateX(-Math.PI / 2); g.setAttribute('aLight', new T.Float32BufferAttribute(new Float32Array(8), 2)); return new T.Mesh(g, stone(load(gravel), gravelN, true)); }

/** The board across the drop. Too late to help. */
export function closedSign() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 144; const p = c.getContext('2d')!; p.fillStyle = '#f2b51d'; p.fillRect(0, 0, 512, 144); p.fillStyle = '#17120f';
  for (let i = -1; i < 14; i++) for (const y of [0, 124]) { p.beginPath(); p.moveTo(i * 40, y + 20); p.lineTo(i * 40 + 20, y); p.lineTo(i * 40 + 40, y); p.lineTo(i * 40 + 20, y + 20); p.fill(); }
  const t = new T.CanvasTexture(c), write = () => { p.fillStyle = '#f2b51d'; p.fillRect(0, 24, 512, 96); p.fillStyle = '#17120f'; p.font = '64px "Bowlby One", "Arial Black", sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText('FLOOR CLOSED', 256, 76, 470); t.needsUpdate = true; };
  write(); document.fonts.load('64px "Bowlby One"').then(write, () => {}); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return new T.Mesh(new T.PlaneGeometry(7.8, 2.2), new T.MeshBasicMaterial({ map: t, color: 0xd8d0c4 }));
}
