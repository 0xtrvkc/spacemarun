// The moment something gets him: a comic-book star, right where it hurt.
import * as T from 'three';

const LAST = 0.26;
export class Star {
  readonly mesh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: `varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT; varying vec2 vU; void main() { float a = atan(vU.y, vU.x) * 1.7507, k = floor(a), spike = abs(fract(a) - 0.5) * 2.0, r = 0.5 + spike * (0.38 + 0.12 * sin(k * 5.3)), d = length(vU) / r; if (d > 1.0 || d < smoothstep(0.45, 1.0, uT)) discard; vec3 c = d > 0.86 ? vec3(0.12, 0.05, 0.1) : d > 0.6 ? vec3(0.95, 0.2, 0.12) : d > 0.34 ? vec3(1.0, 0.8, 0.18) : vec3(1.0, 0.98, 0.9); gl_FragColor = vec4(c, 1.0); }`,
  })); private at = -9; private x = 0; private y = 0;
  constructor() { this.mesh.visible = false; this.mesh.renderOrder = 6; this.mesh.frustumCulled = false; }
  start(now: number, x: number, y: number) { this.at = now; this.x = x; this.y = y; }
  clear() { this.at = -9; this.mesh.visible = false; }
  play(now: number, cam: T.Camera) {
    const t = (now - this.at) / LAST, m = this.mesh; m.visible = t >= 0 && t < 1; if (!m.visible) return; (m.material as T.ShaderMaterial).uniforms.uT.value = t;
    m.position.set(this.x - 0.35, this.y + 1.75, 0.7); m.quaternion.copy(cam.quaternion); m.rotateZ(this.at * 7); m.scale.setScalar(1.1 + (1 - (1 - t) ** 4) * 1.05);
  }
}
