// What a quick step leaves behind: a few see-through copies of him, in the pose he was in, and streaks of speed.
import * as T from 'three';

const COPIES = 4, PARTS = 18, STREAKS = 6, LAST = 0.42, STEP = 0.5;
const glow = () => new T.ShaderMaterial({
  uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: `varying vec3 vN; varying vec3 vV; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vV = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `uniform float uA; varying vec3 vN; varying vec3 vV; void main() { float rim = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(mix(vec3(0.1, 0.28, 1.0), vec3(0.4, 0.62, 1.0), rim * rim), uA * (0.2 + rim * 0.62)); }`,
});
export class Dash {
  readonly root = new T.Group(); private copies: { g: T.Group; m: T.ShaderMaterial; at: number }[] = []; private streaks: T.InstancedMesh; private at = -9; private from = 0; private last = 0; private next = 0; private m = new T.Matrix4();
  constructor() {
    const none = new T.BufferGeometry(); none.setAttribute('position', new T.Float32BufferAttribute([], 3)); none.setAttribute('normal', new T.Float32BufferAttribute([], 3));
    for (let i = 0; i < COPIES; i++) { const g = new T.Group(), m = glow(); g.visible = false; for (let k = 0; k < PARTS; k++) { const o = new T.Mesh(none, m); o.matrixAutoUpdate = false; o.frustumCulled = false; o.renderOrder = 3; g.add(o); } this.root.add(g); this.copies.push({ g, m, at: -9 }); }
    this.streaks = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
      uniforms: { uA: { value: 0 }, uSide: { value: 1 } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: `varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uA, uSide; varying vec2 vU; void main() { float along = uSide > 0.0 ? vU.x : 1.0 - vU.x, across = 1.0 - abs(vU.y * 2.0 - 1.0); gl_FragColor = vec4(0.7, 0.84, 1.0, uA * along * along * across); }`,
    }), STREAKS); this.streaks.frustumCulled = false; this.streaks.visible = false; this.streaks.renderOrder = 3; this.root.add(this.streaks);
  }
  clear() { this.at = -9; this.streaks.visible = false; for (const c of this.copies) { c.at = -9; c.g.visible = false; } }
  start(now: number, x: number) { this.at = now; this.from = x; this.last = 1e9; }
  /** few: phones that can't keep up get two copies instead of four. */
  play(hero: T.Object3D, body: T.Material, x: number, y: number, now: number, few: boolean) {
    const going = now - this.at < LAST; if (going && now - this.at < 0.3 && Math.abs(x - this.last) >= STEP * (few ? 2 : 1) && Math.abs(x - this.from) < 2.1) {
      const c = this.copies[this.next++ % COPIES]; this.last = x; c.at = now; c.g.visible = true; hero.updateMatrixWorld(true); let n = 0;
      hero.traverseVisible((o) => { if (o instanceof T.Mesh && o.material === body && n < PARTS) { const p = c.g.children[n++] as T.Mesh; p.geometry = o.geometry; p.matrix.copy(o.matrixWorld); p.visible = true; } }); for (; n < PARTS; n++) c.g.children[n].visible = false;
    }
    for (const c of this.copies) { const t = (now - c.at) / LAST; c.g.visible = t >= 0 && t < 1; if (c.g.visible) { c.g.position.z = t * 0.9; c.m.uniforms.uA.value = (1 - t) * (1 - t) * 0.8; } }
    this.streaks.visible = going; if (!going) return; const side = Math.sign(x - this.from) || 1, long = Math.abs(x - this.from), u = (this.streaks.material as T.ShaderMaterial).uniforms, fade = 1 - (now - this.at) / LAST; u.uA.value = fade * 0.9; u.uSide.value = side;
    for (let i = 0; i < STREAKS; i++) { const l = Math.max(0.01, long * (0.75 + (i * 0.37) % 0.5)); this.m.makeScale(l, 0.05 + (i % 3) * 0.03, 1).setPosition(x - (side * l) / 2, y + 0.35 + i * 0.34, i % 2 ? -0.25 : 0.3); this.streaks.setMatrixAt(i, this.m); } this.streaks.instanceMatrix.needsUpdate = true;
  }
}
