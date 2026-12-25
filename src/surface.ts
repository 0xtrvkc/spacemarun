// How everything looks: one shader for every solid thing in the game, and the textures it uses.
// Phones run out of time on pixels first, so each pixel gets two texture reads, one sun and two
// lamps, and no extra passes. Everything else (dirt in corners, worn edges) is worked out once at load.
import * as T from 'three';
import toneSheet from './scan/tone.webp?inline';
import bumpSheet from './scan/bump.webp?inline';
import roomBall from './scan/room.webp?inline';

/** Metres between roof lamps. */
export const RIB = 9;

// ---------------------------------------------------------------- finishes
/** soft: light passes into it, like skin or slime. wear: how much paint has come off the edges. */
export interface Finish { rough: number; metal: number; glow: number; soft: number; wear: number; dirt: number; grain?: Grain }
/** The photo scans, in the order tools/scans.py stacks them. */
export const GRAINS = ['paint', 'steel', 'iron', 'rust', 'worn', 'concrete', 'tread', 'wood', 'cloth', 'leather', 'marble', 'brick', 'mud', 'asphalt', 'skin', 'crust'] as const;
export type Grain = (typeof GRAINS)[number];
/** How many times each scan repeats in a metre. */
export const TIMES: Record<Grain, number> = { paint: 0.8, steel: 1.1, iron: 0.7, rust: 0.7, worn: 0.55, concrete: 0.4, tread: 0.9, wood: 0.6, cloth: 2.6, leather: 1.2, marble: 0.45, brick: 0.5, mud: 0.45, asphalt: 0.5, skin: 1.4, crust: 1.6 };
/** What a finish is made of, if nobody said. */
export const grainOf = (f: Finish): Grain => f.grain ?? (f.soft > 0.3 ? 'skin' : f.metal > 0.88 ? 'steel' : f.metal > 0.7 ? 'iron' : f.metal > 0.32 && f.rough > 0.7 ? 'rust' : f.metal > 0.42 ? 'paint' : f.metal > 0.12 ? 'worn' : f.rough > 0.88 ? 'cloth' : f.rough > 0.72 ? 'concrete' : f.rough > 0.55 ? 'leather' : 'paint');
const F = (rough: number, metal = 0, soft = 0, wear = 0, glow = 0, dirt = glow ? 0.1 : 1): Finish => ({ rough, metal, glow, soft, wear, dirt });
const PAINT = F(0.42, 0.25, 0, 1), STEEL = F(0.34, 1, 0, 0.3), IRON = F(0.52, 0.85, 0, 0.8), RUST = F(0.8, 0.35, 0, 0.6), GOLD = F(0.28, 1, 0, 0.2, 0, 0.55), SKIN = F(0.48, 0, 0.55), WET = F(0.2, 0, 0.8), CLOTH = F(0.92, 0, 0.2), RUBBER = F(0.6, 0.1), SHELL = F(0.22, 0.1, 0.15), BONE = F(0.34, 0, 0.35), LIT = F(0.2, 0, 0, 0, 0.85);
const FINISH: Record<number, Finish> = {
  0x1b4bb8: F(0.36, 0.4, 0, 1), 0x10296b: F(0.42, 0.4, 0, 1), 0x23263a: RUBBER, 0xf4ead2: PAINT, 0xff8a00: PAINT, 0x6ff2e4: LIT, 0xe0a283: SKIN,
  0xe0457b: WET, 0x5e0f35: WET, 0xfff3d6: BONE, 0xc23a78: F(0.26, 0, 0.7), 0xd8322b: PAINT, 0xfff6e0: CLOTH, 0xd9c9a0: CLOTH, 0x9bd32f: F(0.07, 0, 1), 0x6fa31c: F(0.07, 0, 1), 0x5dff7a: LIT,
  0x4a4f63: IRON, 0x2b2f3f: IRON, 0xe5261f: PAINT, 0xb9c2cf: STEEL, 0xf0b850: GOLD, 0xd9a441: GOLD, 0xffc933: GOLD, 0x8fa36b: F(0.55, 0.3, 0, 1), 0x56633f: F(0.6, 0.3, 0, 1), 0x5fa83a: SKIN, 0x86c95a: SKIN, 0xff5a36: F(0.36, 0, 0.5), 0xffa05c: SKIN,
  0x8b8f99: IRON, 0x4b4f5c: IRON, 0x3a3f55: IRON, 0x3d3a3a: IRON, 0xb5562c: RUST, 0x9a4a26: RUST, 0xffd23f: PAINT, 0xffc21a: PAINT, 0xb3123f: F(0.22, 0, 0.3), 0x7a4a22: F(0.75, 0, 0.1), 0xa8652b: F(0.68), 0x5b2a1a: F(0.7),
  0xffffff: F(0.12, 0, 0.15, 0, 0, 0.15), 0x1a1218: F(0.25), 0x20151a: F(0.3), 0xf2f2f2: CLOTH, 0xf6ecd8: F(0.24, 0, 0.35), 0x1fa39a: { ...F(0.2, 0.4), grain: 'leather' }, 0xe86aa0: { ...F(0.8), grain: 'cloth' }, 0x54e6ff: F(0.06, 0, 0, 0, 0.55), 0xffe9a8: F(0.4, 0, 0.3), 0xf9d9bd: SKIN,
  0x6d2f8f: SHELL, 0xb04fe0: SHELL, 0xf0a3c4: WET, 0xffb8d8: WET, 0xe9b7d0: F(0.14, 0, 0.9), 0x9b3f8f: F(0.14, 0, 0.7), 0x7d2c66: F(0.08, 0, 0.8), 0x9aa7b5: F(0.3, 1), 0xd5dce6: F(0.12, 1), 0xffe02e: LIT, 0x1c3036: F(0.08, 0.2), 0x46616b: IRON, 0x3d5660: IRON,
};

// ---------------------------------------------------------------- textures
const wrap = (v: number, n: number) => ((v % n) + n) % n;
/** Noise that tiles. Returns a sampler over a size x size field, 0 to 1. */
export function field(size: number, cells: number, octaves: number, seed: number, sx = 1, sy = 1): Float32Array {
  const out = new Float32Array(size * size); let amp = 1, sum = 0;
  for (let o = 0; o < octaves; o++) {
    const nx = Math.max(1, Math.round(cells * sx)) << o, ny = Math.max(1, Math.round(cells * sy)) << o, grid = new Float32Array(nx * ny); let s = seed * 7919 + o * 104729 + 1;
    for (let i = 0; i < grid.length; i++) { s = (s * 16807) % 2147483647; grid[i] = s / 2147483647; }
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * ny, y0 = Math.floor(gy), fy = gy - y0, wy = fy * fy * (3 - 2 * fy), r0 = y0 * nx, r1 = ((y0 + 1) % ny) * nx;
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * nx, x0 = Math.floor(gx), fx = gx - x0, wx = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % nx;
        const a = grid[r0 + x0] + (grid[r0 + x1] - grid[r0 + x0]) * wx, b = grid[r1 + x0] + (grid[r1 + x1] - grid[r1 + x0]) * wx; out[y * size + x] += (a + (b - a) * wy) * amp;
      }
    }
    sum += amp; amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
}
/** Packs a height map and two masks: rg = slope, b = cleanliness, a = scratches. */
function pack(size: number, height: Float32Array, clean: Float32Array, scratch: Float32Array, bump: number) {
  const px = new Uint8Array(size * size * 4), at = (x: number, y: number) => height[wrap(y, size) * size + wrap(x, size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, c = (v: number) => Math.max(0, Math.min(255, v));
    px[i * 4] = c(127.5 + (at(x - 1, y) - at(x + 1, y)) * bump * 127.5); px[i * 4 + 1] = c(127.5 + (at(x, y - 1) - at(x, y + 1)) * bump * 127.5); px[i * 4 + 2] = c(clean[i] * 255); px[i * 4 + 3] = c(scratch[i] * 255);
  }
  const t = new T.DataTexture(px, size, size); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
function scratches(size: number, n: number, seed: number, along: number): Float32Array {
  const f = new Float32Array(size * size); let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { let x = rnd() * size, y = rnd() * size; const a = along + (rnd() - 0.5) * 1.5, len = 8 + rnd() * rnd() * size * 0.5, k = 0.3 + rnd() * 0.7; for (let t = 0; t < len; t++) { x += Math.cos(a); y += Math.sin(a); f[wrap(Math.round(y), size) * size + wrap(Math.round(x), size)] = k * (1 - Math.abs(t / len - 0.5)); } }
  return f;
}
/** Dents, grime and scratches, for anything that is not the floor. */
function detailTexture() {
  const n = 256, h = field(n, 5, 5, 3), grime = field(n, 3, 5, 11), s = scratches(n, 130, 77, 0.4), clean = new Float32Array(n * n), mask = new Float32Array(n * n);
  for (let i = 0; i < clean.length; i++) { clean[i] = 1 - Math.max(0, 0.62 - grime[i]) * 1.9; mask[i] = Math.min(1, s[i] * 0.55 + Math.max(0, grime[i] - 0.3) * 0.9); h[i] -= s[i] * 0.08; }
  const t = pack(n, h, clean, mask, 1.6); t.minFilter = T.LinearMipmapNearestFilter; return t;
}
/** The scans, one layer each. Plain grey until the picture has been unpacked. */
const LAYERS = GRAINS.length;
function sheet(uri: string): T.DataArrayTexture {
  const t = new T.DataArrayTexture(new Uint8Array(4 * LAYERS).fill(128), 1, 1, LAYERS); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
  waits.push(pixels(uri).then(({ data, width }) => {
    const row = width * 4, tile = row * width; for (let l = 0; l < LAYERS; l++) for (let y = 0; y < width >> 1; y++) { const a = l * tile + y * row, b = l * tile + (width - 1 - y) * row, keep = data.slice(a, a + row); data.copyWithin(a, b, b + row); data.set(keep, b); } // up is up
    t.dispose(); t.image = { data: new Uint8Array(data.buffer), width, height: width, depth: LAYERS }; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  }));
  return t;
}
const waits: Promise<void>[] = [];
/** When the scans are in. */
export const ready = () => Promise.all(waits);
async function pixels(uri: string) { const i = new Image(); i.src = uri; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const p = c.getContext('2d', { willReadFrequently: true })!; p.drawImage(i, 0, 0); return p.getImageData(0, 0, i.width, i.height); }
/** What shiny things reflect: a real station hall at night, seen in a mirror ball. */
function room(): T.DataTexture {
  const t = new T.DataTexture(new Uint8Array([60, 60, 60, 255]), 1, 1); t.needsUpdate = true;
  waits.push(pixels(roomBall).then(({ data, width }) => { t.dispose(); t.image = { data: new Uint8Array(data.buffer), width, height: width }; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; })); return t;
}

// ---------------------------------------------------------------- the shader
/** Shared by every material, so changing one changes the whole station. */
export const world = {
  uDetail: { value: detailTexture() }, uFloor: { value: null as T.Texture | null }, uTone: { value: sheet(toneSheet) }, uBump: { value: sheet(bumpSheet) }, uRoom: { value: room() },
  /** What the floor is made of here: which scan, and how often it repeats in a metre. */
  uBed: { value: new T.Vector2(6, 0.9) },
  /** Lamp row: z of one of them, and height of the roof. */
  uRib: { value: 0 }, uRoof: { value: 5.25 }, uDist: { value: 0 }, uTread: { value: 1 },
  uLamp: { value: new T.Color() }, uSky: { value: new T.Color() }, uGround: { value: new T.Color() }, uFog: { value: new T.Color() },
};
const VERT = /* glsl */ `
attribute vec4 aSurf; attribute vec4 aWear; attribute vec4 color;
uniform vec3 uColor; uniform float uRoof;
varying vec3 vPos; varying vec3 vNor; varying vec3 vCol; varying vec4 vSurf; varying vec4 vWear; varying vec2 vUv2; flat varying float vGrain;
#ifndef LITE
varying vec3 vTan;
#endif
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  vec4 p = m * vec4(position, 1.0); vPos = p.xyz; mat3 r = mat3(m); vNor = normalize(r * normal);
  #ifndef LITE
    vTan = r * (aWear.z < 0.25 ? vec3(0., 0., 1.) : vec3(1., 0., 0.));
  #endif
  vGrain = floor(color.a * 255.0 + 0.5);
  vCol = uColor.r < 0.0 ? vec3(0.17) * dot(color.rgb, vec3(0.5)) + 0.06 : color.rgb * color.rgb * uColor; // below zero: bare grey plastic
  #ifdef USE_INSTANCING_COLOR
    vCol *= instanceColor;
  #endif
  // How much of the roof lamps this side catches. Where along the station is left to each pixel.
  vec2 up = vec2(-p.x * 0.55, max(0.3, uRoof - p.y - (p.y < -6.5 ? 12.0 : 0.0))); float d2 = dot(up, up);
  vSurf = aSurf; vUv2 = uv; vWear = vec4(aWear.xy, (clamp(dot(vNor.xy, up) * inversesqrt(d2), 0.0, 1.0) + 0.16 + aSurf.w * 0.2) * 30.0 / (d2 + 7.0), aWear.w);
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
/** Shared by everything that is lit: far things sink into haze, which glows where the lamps are. */
export const AIR = /* glsl */ `
vec3 film(vec3 c) { return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0); }
vec3 airy(vec3 c, vec3 fog, vec3 lamp, float dist, float high) { float k = 1.0 - exp(-dist * dist * 0.00042); vec3 haze = fog + lamp * (0.045 + 0.075 * exp(-max(0.0, high) * 0.22)); c = mix(sqrt(film(c)), haze, k); return mix(c, c * c * (3.0 - 2.0 * c), 0.35); }`;
const FRAG = /* glsl */ `
precision highp float; precision highp sampler2DArray;
uniform sampler2D uFloor, uRoom; uniform sampler2DArray uTone, uBump; uniform vec3 uLamp, uSky, uGround, uFog; uniform vec2 uBed; uniform float uRib, uRoof, uDist, uTread;
varying vec3 vPos; varying vec3 vNor; varying vec3 vCol; varying vec4 vSurf; varying vec4 vWear; varying vec2 vUv2; flat varying float vGrain;
#ifndef LITE
varying vec3 vTan;
#endif
const vec3 SUN = vec3(-0.347, 0.78, 0.52); const vec3 SUNLIGHT = vec3(1.75, 1.85, 2.0);
// Metres to the nearest lamp row, along the station.
float row(float z) { return abs(fract((z - uRib) * ${(1 / RIB).toFixed(6)} + 0.5) - 0.5) * ${RIB}.0; }
vec3 mirror(vec3 R, float rough) { vec3 E = textureLod(uRoom, R.xy * inversesqrt(8.0 * R.z + 8.001) + 0.5, rough * 6.5).rgb; return E * E * 4.0; }
// How much a surface reflects, by angle and roughness (Lazarov and Karis, as used on phones by Unreal).
vec3 sheen(vec3 f0, float rough, float nv) { vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; vec2 k = vec2(-1.04, 1.04) * a + r.zw; return f0 * k.x + k.y; }
float spark(float nh, float lh, float rough) { float a2 = rough * rough * rough * rough, q = nh * nh * (a2 - 1.0) + 1.0; return min(14.0, a2 / (q * q * max(0.1, lh * lh) * (rough * 8.0 + 4.0))); }
${AIR}
void main() {
  vec3 V = cameraPosition - vPos; float dist = length(V), high = vPos.y - (vPos.y < -6.5 ? -12.0 : 0.0); V /= dist; vec3 c; float dz = row(vPos.z), lamp = 1.0 / (1.0 + dz * dz * 0.2);
  #ifdef DECK
    // The place's own floor: painted colours and how wet it is, on top of a scan of the real thing.
    vec2 at = vec2(vPos.x, uDist - vPos.z); vec4 floorMap = texture(uFloor, vec2(at.x + 4.4, at.y) * 0.1136364); vec3 bed = vec3(at * uBed.y, uBed.x), tone = texture(uTone, bed).rgb; tone *= tone * 4.0; float side = abs(vPos.x), wet = smoothstep(0.45, 0.95, floorMap.a);
    vec3 far = texture(uTone, vec3(at.yx * 0.071 + 0.3, 5.0)).rgb; tone *= 0.45 + 2.2 * far.g * far.g; // big stains, so the repeat never shows
    vec3 base = vCol * floorMap.rgb * floorMap.rgb * 3.4 * tone; float line = min(abs(side - 1.1), abs(side - 3.3)), paint = uTread * (1.0 - smoothstep(0.045, 0.06, line)) * smoothstep(0.5, 1.0, tone.g + 0.25); base = mix(base, vec3(0.62, 0.52, 0.32) * (0.4 + 0.6 * tone), paint); base *= 1.0 - wet * 0.45;
    #ifdef LITE
      vec3 N = vec3(0.0, 1.0, 0.0); float rough = 0.6;
    #else
      vec3 b = texture(uBump, bed).rgb - vec3(0.5); b.xy *= 1.0 - wet * 0.9; vec3 N = normalize(vec3(b.x * 1.8, 1.0, -b.y * 1.8)); float rough = clamp(mix(0.5 + (0.333 - floorMap.a) * 0.5, 0.06, wet) + b.z * 0.8 + (1.0 - far.g) * 0.15 + paint * 0.2, 0.06, 1.0);
    #endif
    vec2 up = vec2(-vPos.x * 0.55, uRoof); float d2 = dot(up, up), edge = 0.35 + 0.65 * smoothstep(4.0, 3.0, side), metal = uTread * (1.0 - paint) * 0.75;
    c = base * (SUNLIGHT * (max(0.0, dot(N, SUN)) * 0.62) + uLamp * (lamp * max(0.0, dot(N.xy, up) * inversesqrt(d2)) * 36.0 / (d2 + 7.0)) + mix(uGround, uSky, 0.75) * 0.6) * edge * (0.42 - metal * 0.3);
    #ifndef LITE
      // Lamps mirrored in the floor, blurrier where it is rougher or further away.
      float nv = clamp(dot(N, V), 0.02, 1.0); vec3 F = sheen(mix(vec3(0.04), base * 1.4 + 0.05, metal), rough, nv), R = reflect(-V, N); R.y = max(0.03, R.y); float t = (uRoof - high) / R.y, w = 0.25 + rough * min(t, 40.0) * 0.2;
      float bar = smoothstep(w, 0.0, row(vPos.z + R.z * t) - 0.1) * smoothstep(1.7 + w, 1.7 - w, abs(vPos.x + R.x * t)) / (0.35 + w * 1.1);
      vec3 H = normalize(V + SUN); c += (uLamp * bar * (1.0 - min(dist * 0.012, 0.6)) * 5.0 + mirror(R, rough) * uLamp * 1.6 + uSky * 0.4 + SUNLIGHT * spark(clamp(dot(N, H), 0.0, 1.0), dot(SUN, H), max(rough, 0.2)) * 0.6) * F * edge;
    #endif
  #else
    vec3 N = normalize(vNor), G = N, base = vCol; float rough = vSurf.x, metal = vSurf.y, soft = vSurf.w, ao = vWear.x, hard = 1.0 - soft; vec3 spot = vec3(vUv2, vGrain), tone = texture(uTone, spot).rgb; tone *= tone * 4.0; float dull = dot(mix(vec3(1.0), tone, vWear.w), vec3(0.333)); tone = mix(vec3(1.0), tone, vWear.w * (vGrain < 0.5 ? 0.55 : 0.9)); // paint keeps its colour
    vec3 b = vec3(0.0);
    #if !defined(LITE)
      b = (texture(uBump, spot).rgb - vec3(0.5)) * vWear.w; N = normalize(N + (vTan * b.x + cross(N, vTan) * b.y) * (1.6 + soft));
    #endif
    float dirt = (1.0 - smoothstep(0.25, 0.85, ao + (dull - 1.0) * 0.25)) * vWear.w; // muck sits in the corners
    base *= tone; rough = clamp(rough + b.z * 0.9 + (1.0 - dull) * 0.12, 0.06, 1.0);
    float bare = smoothstep(0.36, 0.56, vWear.y * 0.5 + (dull - 1.0) * 0.55 + b.z * 0.8) * step(0.02, vWear.y); base = mix(base, vec3(0.42, 0.41, 0.4) * tone, bare); metal = max(metal, bare * 0.95); rough = mix(rough, 0.36, bare);
    base = mix(base, vec3(0.075, 0.058, 0.043) * tone, dirt * 0.72); metal *= 1.0 - dirt * 0.8; rough = mix(rough, 0.9, dirt * 0.8);
    float nl = dot(N, SUN), ns = dot(N, G); vec3 sunny = soft > 0.05 ? clamp((nl + soft * vec3(0.55, 0.3, 0.22)) / (1.0 + soft * vec3(0.55, 0.3, 0.22)), 0.0, 1.0) : vec3(clamp(nl, 0.0, 1.0)); // red light travels furthest inside skin
    vec3 D = SUNLIGHT * sunny * (0.25 + 0.75 * ao) + uLamp * (vWear.z * lamp * ao * ns) + mix(uGround, uSky, N.y * 0.5 + 0.5) * (ao * ao * 0.8);
    c = base * D * ((1.0 - metal) * 0.42);
    #ifdef LITE
      c += base * D * (metal * 0.2);
    #else
      float nv = clamp(dot(N, V), 0.02, 1.0); vec3 F = sheen(mix(vec3(0.04), base, metal), rough, nv), R = reflect(-V, N), H = normalize(V + SUN); float up = max(0.0, uRoof - high), seen = clamp(nv + ao, 0.0, 1.0); seen = clamp(seen * seen - 1.0 + ao, 0.0, 1.0);
      // The lamp rows overhead, as long soft strips.
      float t = up / max(R.y, 0.05), w = 0.4 + rough * min(t, 20.0) * 0.45, strip = R.y > 0.0 ? smoothstep(w, 0.0, row(vPos.z + R.z * t) - 0.1) * smoothstep(1.7 + w, 1.7 - w, abs(vPos.x + R.x * t)) / (0.3 + w) : 0.0;
      c += (SUNLIGHT * (spark(clamp(dot(N, H), 0.0, 1.0), dot(SUN, H), rough) * clamp(nl, 0.0, 1.0) * ao * 1.5) + (mirror(R, rough) * 1.7 * mix(vec3(1.0), uLamp, 0.6) + uLamp * strip * 2.2 + mix(uGround, uSky, R.y * 0.5 + 0.5) * 0.45) * seen) * F;
      c += base * (soft * exp2(-6.0 * nv) * 0.35) * uLamp;
    #endif
    c += vCol * (soft * 0.05 + vSurf.z * 2.4);
  #endif
  gl_FragColor = vec4(airy(c, uFog, uLamp, dist, high), 1.0);
}`;
const all = new Set<T.ShaderMaterial>();
let lite = false;
/** The cheap version, for phones that can't keep up: no reflections, no dents. Colours, light and dirt stay. */
export function setLite(on: boolean) { if (on === lite) return; lite = on; for (const m of all) { if (on) m.defines.LITE = ''; else delete m.defines.LITE; m.needsUpdate = true; } }

/** Lets another material follow the cheap switch too. */
export function cheapens<M extends T.ShaderMaterial>(m: M): M { all.add(m); if (lite) m.defines.LITE = ''; return m; }
/** Every solid thing uses one of these. `color` can be changed at any time. */
export class Surf extends T.ShaderMaterial {
  color: T.Color; finish: Finish;
  constructor(hex: number, finish?: Partial<Finish>, o: T.ShaderMaterialParameters & { deck?: boolean; plain?: boolean } = {}) {
    const { deck, plain, ...rest } = o, color = new T.Color(hex);
    super({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...world, uColor: { value: color } }, defines: { ...(deck && { DECK: '' }), ...(plain && { PLAIN: '' }), ...(lite && { LITE: '' }) }, ...rest });
    this.color = color; all.add(this); this.finish = { ...(FINISH[hex] ?? F(0.5, 0.05, 0, 0.5)), ...finish };
  }
}

/** Squashes things flat onto the deck, away from the sun. The stencil stops overlaps going darker. */
export const shade = new T.ShaderMaterial({
  vertexShader: `void main() { vec4 p = modelMatrix * vec4(position, 1.0); float ground = modelMatrix[3].y < -8.0 ? -12.0 : 0.0, y = max(p.y - ground, 0.0); p.x += y * 0.42; p.z -= y * 0.5; p.y = ground + 0.02; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `void main() { gl_FragColor = vec4(0.015, 0.01, 0.03, 0.55); }`,
  transparent: true, depthWrite: false, side: T.DoubleSide, stencilWrite: true, stencilRef: 0, stencilFunc: T.EqualStencilFunc, stencilZPass: T.IncrementStencilOp,
});

// ---------------------------------------------------------------- baking
/** A box whose edges catch the light. */
export function bevelled(w: number, h: number, d: number, b = Math.min(w, h, d) < 0.07 ? 0 : Math.min(0.035, Math.min(w, h, d) * 0.2)) {
  const pos: number[] = [], nor: number[] = [], edge: number[] = [], half = [w / 2, h / 2, d / 2];
  type P = { p: number[]; n: number[] };
  const corner = (s: number[], axis: number): P => ({ p: [0, 1, 2].map((i) => s[i] * (i === axis ? half[i] : half[i] - b)), n: [0, 1, 2].map((i) => (i === axis ? s[i] : 0)) });
  const tri = (a: P, c: P, e: P, k: number) => { // turned to face outwards
    const u = [0, 1, 2].map((i) => c.p[i] - a.p[i]), v = [0, 1, 2].map((i) => e.p[i] - a.p[i]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], out = [0, 1, 2].reduce((t, i) => t + x[i] * (a.n[i] + c.n[i] + e.n[i]), 0);
    for (const q of out > 0 ? [a, c, e] : [a, e, c]) { pos.push(...q.p); nor.push(...q.n); edge.push(k); }
  };
  for (let ax = 0; ax < 3; ax++) { const [i, j] = [0, 1, 2].filter((k) => k !== ax); for (const s of [-1, 1]) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => { const v = [0, 0, 0]; v[ax] = s; v[i] = a; v[j] = c; return corner(v, ax); }); tri(q[0], q[1], q[2], 0); tri(q[0], q[2], q[3], 0); } }
  if (b > 0.004) {
    for (let run = 0; run < 3; run++) { const [i, j] = [0, 1, 2].filter((k) => k !== run); for (const a of [-1, 1]) for (const c of [-1, 1]) { const v = (r: number) => { const o = [0, 0, 0]; o[run] = r; o[i] = a; o[j] = c; return o; }, q = [corner(v(-1), i), corner(v(1), i), corner(v(1), j), corner(v(-1), j)]; tri(q[0], q[1], q[2], 1); tri(q[0], q[2], q[3], 1); } }
    for (const a of [-1, 1]) for (const c of [-1, 1]) for (const e of [-1, 1]) tri(corner([a, c, e], 0), corner([a, c, e], 1), corner([a, c, e], 2), 1);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('edge', new T.Float32BufferAttribute(edge, 1)); return g;
}

const RAYS = Array.from({ length: 14 }, (_, i) => { const y = 1 - (i + 0.5) / 7, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
/** Dark corners: fills a coarse grid with the shape, then looks around from every point. */
function corners(pos: Float32Array, nor: Float32Array, out: Uint8Array) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
  const cell = Math.max(0.05, Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 44), n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 1), grid = new Uint8Array(n[0] * n[1] * n[2]), stands = lo[1] > -0.3 && lo[1] < 0.2;
  const id = (x: number, y: number, z: number) => { const a = Math.floor((x - lo[0]) / cell), b = Math.floor((y - lo[1]) / cell), c = Math.floor((z - lo[2]) / cell); return a < 0 || b < 0 || c < 0 || a >= n[0] || b >= n[1] || c >= n[2] ? -1 : a + n[0] * (b + n[1] * c); };
  for (let t = 0; t < pos.length; t += 9) {
    const u = Math.hypot(pos[t + 3] - pos[t], pos[t + 4] - pos[t + 1], pos[t + 5] - pos[t + 2]), v = Math.hypot(pos[t + 6] - pos[t], pos[t + 7] - pos[t + 1], pos[t + 8] - pos[t + 2]), k = Math.min(24, Math.ceil(Math.max(u, v) / cell) + 1);
    for (let a = 0; a <= k; a++) for (let b = 0; b <= k - a; b++) { const p = a / k, q = b / k, r = 1 - p - q, at = (j: number) => pos[t + j] * r + pos[t + 3 + j] * p + pos[t + 6 + j] * q, i = id(at(0), at(1), at(2)); if (i >= 0) grid[i] = 1; }
  }
  for (let i = 0; i < pos.length; i += 3) {
    let open = 0, all = 0; const nx = nor[i], ny = nor[i + 1], nz = nor[i + 2], x = pos[i] + nx * cell * 1.5, y = pos[i + 1] + ny * cell * 1.5, z = pos[i + 2] + nz * cell * 1.5;
    for (const [a, b, c] of RAYS) { const f = a * nx + b * ny + c * nz; if (f < 0.12) continue; all += f; let free = 1; for (let s = 0; s < 6; s++) { const d = cell * (0.4 + s * 1.25), yy = y + b * d, g = id(x + a * d, yy, z + c * d); if ((g >= 0 && grid[g]) || (stands && yy < 0)) { free = s / 7; break; } } open += f * free; }
    out[(i / 3) * 4] = Math.round(255 * Math.min(1, 0.12 + 1.02 * (all ? open / all : 1)));
  }
}

/** Joins parts into one geometry with everything the shader wants stored on it. */
export function bake(parts: { geo: T.BufferGeometry; matrix: T.Matrix4; color: T.Color; finish: Finish }[]): T.BufferGeometry {
  let n = 0; const raw = parts.map((p) => { const g = p.geo.index ? p.geo.toNonIndexed() : p.geo; n += g.getAttribute('position').count; return g; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 4), surf = new Uint8Array(n * 4), wear = new Uint8Array(n * 4), uv = new Float32Array(n * 2), times = new Float32Array(n), v = new T.Vector3(), nm = new T.Matrix3(); let o = 0;
  parts.forEach((part, k) => {
    const g = raw[k], p = g.getAttribute('position'), q = g.getAttribute('normal'), e = g.getAttribute('edge'), f = part.finish, c = part.color, grain = grainOf(f), layer = GRAINS.indexOf(grain); times.fill(TIMES[grain], o, o + p.count); nm.getNormalMatrix(part.matrix); const flip = part.matrix.determinant() < 0;
    for (let i = 0; i < p.count; i++) {
      const src = flip ? i - (i % 3) + (2 - (i % 3)) : i, j = o + i; v.fromBufferAttribute(p, src).applyMatrix4(part.matrix).toArray(pos, j * 3); v.fromBufferAttribute(q, src);
      const rim = e ? e.getX(src) : 0.8 * Math.min(1, Math.max(0, 1 - Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) - 0.12) * 5) * (p.count < 700 ? 1 : 0);
      v.applyMatrix3(nm).normalize().toArray(nor, j * 3); const b = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 255);
      col.set([b(Math.sqrt(c.r)), b(Math.sqrt(c.g)), b(Math.sqrt(c.b)), layer], j * 4); surf.set([b(f.rough), b(f.metal), b(f.glow), b(f.soft)], j * 4); wear[j * 4] = 255; wear[j * 4 + 3] = b(f.dirt); wear[j * 4 + 1] = b(rim * f.wear);
    }
    o += p.count;
  });
  // Flat texture coordinates, in metres, from whichever side each triangle mostly faces.
  for (let t = 0; t < n; t += 3) {
    const a = [0, 1, 2].map((k) => Math.abs(nor[t * 3 + k] + nor[t * 3 + 3 + k] + nor[t * 3 + 6 + k])), axis = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2;
    for (let i = t; i < t + 3; i++) { uv[i * 2] = pos[i * 3 + (axis === 0 ? 2 : 0)] * times[i] + axis * 0.37; uv[i * 2 + 1] = pos[i * 3 + (axis === 1 ? 2 : 1)] * times[i]; wear[i * 4 + 2] = axis === 0 ? 0 : 255; }
  }
  corners(pos, nor, wear);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 4, true)); g.setAttribute('aSurf', new T.BufferAttribute(surf, 4, true)); g.setAttribute('aWear', new T.BufferAttribute(wear, 4, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}

const lump = new T.SphereGeometry(0.5, 8, 5), brick = new T.BoxGeometry(1, 1, 1);
/** The same shape for its shadow, which only needs an outline: rounded things get simpler and small ones are skipped. */
export function outline(parts: { geo: T.BufferGeometry; matrix: T.Matrix4 }[]) {
  const pos: number[] = [], v = new T.Vector3(), at = new T.Vector3(), size = new T.Vector3();
  for (const p of parts) {
    p.geo.computeBoundingBox(); p.geo.boundingBox!.getSize(size).multiply(at.setFromMatrixScale(p.matrix)); if (Math.max(size.x, size.y, size.z) < 0.16) continue;
    const boxy = p.geo.hasAttribute('edge') || p.geo.type === 'RoundedBoxGeometry' || (p.geo as { parameters?: { radiusTop?: number } }).parameters === undefined, src = p.geo.type === 'SphereGeometry' ? lump : boxy ? brick : p.geo, m = p.matrix.clone();
    if (boxy) { const s = p.geo.boundingBox!.getSize(new T.Vector3()); m.multiply(new T.Matrix4().makeScale(s.x, s.y, s.z)); }
    const q = src.getAttribute('position'), ix = src.index; for (let i = 0; i < (ix ? ix.count : q.count); i++) { v.fromBufferAttribute(q, ix ? ix.getX(i) : i).applyMatrix4(m); pos.push(v.x, v.y, v.z); }
  }
  if (!pos.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return g;
}

// ---------------------------------------------------------------- soft light and space
/** A round, soft spot of light. */
export function spot() {
  const n = 64, px = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const d = Math.hypot((i % n) - 31.5, Math.floor(i / n) - 31.5) / 32, v = Math.max(0, 1 - d); px.set([255, 255, 255, Math.round(255 * v * v * (3 - 2 * v) * 0.9)], i * 4); }
  const t = new T.DataTexture(px, n, n); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
/** Clouds of gas far away, wrapped round the inside of a ball. */
export function nebula() {
  const n = 256, a = field(n, 3, 6, 41), b = field(n, 4, 6, 57), px = new Uint8Array(n * n * 4); let s = 9;
  for (let i = 0; i < n * n; i++) { s = (s * 16807) % 2147483647; const lat = Math.abs(Math.floor(i / n) / n - 0.56), band = Math.max(0, 1 - lat * 3.4), k = Math.max(0, a[i] - 0.42) * 2.6 * band, w = Math.max(0, b[i] - 0.46) * 2.4 * band, d = (s / 2147483647) * 3; px.set([5 + k * 66 + w * 20 + d, 6 + k * 40 + w * 36 + d, 10 + k * 38 + w * 58 + d, 255], i * 4); }
  const t = new T.DataTexture(px, n, n); t.wrapS = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; return t;
}
/** A gas giant: bands that curl into each other, a dark side, and a thin bright edge of air. */
export function gasGiant() {
  const n = 256, a = field(n, 4, 5, 71, 1, 1), px = new Uint8Array(n * n * 4), ramp = [[196, 122, 74], [232, 190, 140], [150, 84, 62], [240, 214, 176], [178, 112, 84], [214, 160, 112]];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, v = (y / n) * 13 + (a[i] - 0.5) * 2.6 + a[(wrap(y * 3, n)) * n + x] * 0.7, k = Math.floor(v), f = v - k, p = ramp[wrap(k, 6)], q = ramp[wrap(k + 1, 6)], m = f * f * (3 - 2 * f); px.set([0, 1, 2].map((c) => p[c] + (q[c] - p[c]) * m).concat(255), i * 4); }
  const t = new T.DataTexture(px, n, n); t.wrapS = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return new T.ShaderMaterial({
    uniforms: { map: { value: t } }, vertexShader: `varying vec2 vU; varying vec3 vN; varying vec3 vV; void main() { vU = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 p = modelMatrix * vec4(position, 1.0); vV = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main() { vec3 N = normalize(vN); float l = clamp(dot(N, normalize(vec3(-0.75, 0.5, 0.45))) * 1.15 + 0.08, 0.0, 1.0), rim = pow(1.0 - clamp(dot(N, normalize(vV)), 0.0, 1.0), 3.0); vec3 c = texture2D(map, vU).rgb * (0.05 + l) + vec3(0.45, 0.65, 0.95) * rim * l; gl_FragColor = vec4(c, 1.0); }`,
  });
}

/** What the coloured marks look like, side by side: a soft glow, a gold ring, a target. */
export const MARK = { glow: 0, ring: 1, target: 2 } as const;
export function marks(flat: boolean, max: number) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 128; const p = c.getContext('2d')!; p.lineJoin = 'round'; p.strokeStyle = p.fillStyle = '#fff';
  const red = p.createRadialGradient(64, 64, 0, 64, 64, 62); red.addColorStop(0, 'rgba(255,255,255,1)'); red.addColorStop(0.5, 'rgba(255,255,255,.75)'); red.addColorStop(1, 'rgba(255,255,255,0)'); p.fillStyle = red; p.fillRect(0, 0, 128, 128);
  const halo = p.createRadialGradient(192, 64, 26, 192, 64, 63); halo.addColorStop(0, 'rgba(255,255,255,.12)'); halo.addColorStop(0.62, 'rgba(255,255,255,.3)'); halo.addColorStop(1, 'rgba(255,255,255,0)'); p.fillStyle = halo; p.fillRect(128, 0, 128, 128); p.lineWidth = 8; p.beginPath(); p.arc(192, 64, 48, 0, 7); p.stroke();
  p.lineWidth = 10; for (let i = 0; i < 4; i++) { p.beginPath(); p.arc(320, 64, 46, i * 1.571 + 0.3, i * 1.571 + 1.27); p.stroke(); p.save(); p.translate(320, 64); p.rotate(i * 1.571); p.fillStyle = '#fff'; p.fillRect(30, -5, 32, 10); p.restore(); }
  const map = new T.CanvasTexture(c); map.colorSpace = T.NoColorSpace; const g = new T.PlaneGeometry(1, 1); if (flat) g.rotateX(-Math.PI / 2); g.setAttribute('aMark', new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage));
  const m = new T.InstancedMesh(g, new T.ShaderMaterial({
    uniforms: { map: { value: map } }, transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide,
    vertexShader: `attribute vec4 aMark; varying vec2 vU; varying vec3 vC; varying float vA; void main() { vU = vec2((clamp(uv.x, 0.02, 0.98) + floor(aMark.x)) / 3.0, uv.y); int k = int(aMark.y + 0.5); vC = k == 0 ? vec3(1.0, 0.16, 0.1) : k == 1 ? vec3(1.0, 0.8, 0.18) : vec3(0.25, 0.95, 1.0); vA = aMark.z; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec3 vC; varying float vA; void main() { float a = texture2D(map, vU).a * vA; if (a < 0.02) discard; gl_FragColor = vec4(vC, a); }`,
  }), max); m.frustumCulled = false; m.count = 0; return m;
}
