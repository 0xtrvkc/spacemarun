// The Assault's second jump: he kicks off nothing at all, so the nothing gets a shockwave, fire and smoke.
import * as T from 'three';

const PUFFS = 22, LAST = 0.6;
export class Blast {
  readonly root = new T.Group(); private ring: T.Mesh; private puffs: T.InstancedMesh; private at = -9; private fresh = false; private m = new T.Matrix4();
  constructor() {
    const flat = new T.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2); const skin = (vert: string, frag: string, blending: T.Blending) => new T.ShaderMaterial({ uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending, vertexShader: `varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; ${vert} }`, fragmentShader: `uniform float uT; varying vec2 vU; void main() { float d = length(vU); if (d > 1.0) discard; ${frag} }` });
    this.ring = new T.Mesh(flat, skin('gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);', 'float rim = smoothstep(0.55, 0.86, d) * smoothstep(1.0, 0.9, d); gl_FragColor = vec4(mix(vec3(1.0, 0.95, 0.75), vec3(1.0, 0.5, 0.12), uT), (rim + (1.0 - d) * 0.35 * (1.0 - uT)) * (1.0 - uT) * (1.0 - uT));', T.AdditiveBlending));
    this.puffs = new T.InstancedMesh(new T.PlaneGeometry(1, 1), skin('gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);', 'float soft = 1.0 - d * d; vec3 c = mix(vec3(1.0, 0.86, 0.45), vec3(0.98, 0.42, 0.1), smoothstep(0.1, 0.62, uT * 0.8 + d * 0.6)); c = mix(c, vec3(0.5, 0.46, 0.46), smoothstep(0.18, 0.5, uT)); gl_FragColor = vec4(c, soft * 0.85 * (1.0 - uT));', T.NormalBlending), PUFFS);
    this.puffs.frustumCulled = false; this.ring.renderOrder = this.puffs.renderOrder = 3; this.root.add(this.ring, this.puffs); this.root.visible = false;
  }
  start(now: number) { this.at = now; this.fresh = true; }
  clear() { this.at = -9; this.root.visible = false; }
  /** 0 to 1 through the jump, or more when it is over. */
  far(now: number) { return (now - this.at) / LAST; }
  play(x: number, y: number, now: number) {
    const t = this.far(now), on = t >= 0 && t < 1; this.root.visible = on; if (!on) return; if (this.fresh) { this.root.position.set(x, y, 0); this.fresh = false; }
    const out = 1 - (1 - t) ** 3; for (const o of [this.ring, this.puffs]) (o.material as T.ShaderMaterial).uniforms.uT.value = t; this.ring.scale.setScalar(1.2 + out * 4); this.root.position.z = t * 1.2;
    for (let i = 0; i < PUFFS; i++) { const a = i * 2.4, up = (i * 0.618) % 1, r = 0.25 + out * (0.55 + up * 1.25), s = (0.34 + (i % 4) * 0.1) * (0.8 + out * 1.1); this.m.makeScale(s, s, 1).setPosition(Math.cos(a) * r, 0.25 - out * (1.3 - up * 1.25), Math.sin(a) * r * 0.6); this.puffs.setMatrixAt(i, this.m); } this.puffs.instanceMatrix.needsUpdate = true;
  }
}
