// The air itself: light falling from the lamps, and dust drifting through it. Real light shafts need extra
// passes that phones can't spare, so these are a few see-through curtains and some dots.
import * as T from 'three';
import { RIB, world } from './surface';

const SHAFTS = 4, DUST = 90;
export class Air {
  readonly group = new T.Group(); private dust: T.Points; private shafts: T.InstancedMesh; private time = { value: 0 };
  constructor() {
    const { uRib, uRoof, uLamp, uDist } = world, quad = new T.PlaneGeometry(1, 1);
    this.shafts = new T.InstancedMesh(quad, new T.ShaderMaterial({
      uniforms: { uRib, uRoof, uLamp, uTime: this.time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: `uniform float uRib, uRoof; varying vec2 vU; varying float vA; void main() { float down = 0.5 - position.y, z = mod(uRib, ${RIB}.0) - ${RIB}.0 * float(gl_InstanceID + 1); vU = vec2(uv.x * 2.0 - 1.0, down); vec4 p = vec4(position.x * mix(3.6, 8.6, down), uRoof - 0.45 - down * (uRoof - 0.5), z + down * 0.8, 1.0); vA = smoothstep(5.0, 11.0, distance(p.xyz, cameraPosition)); gl_Position = vA > 0.02 ? projectionMatrix * viewMatrix * p : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform vec3 uLamp; varying vec2 vU; varying float vA; void main() { float side = 1.0 - vU.x * vU.x, a = side * side * exp(-vU.y * 2.6) * (1.0 - vU.y) * vA * 0.15; gl_FragColor = vec4(uLamp * a, 1.0); }`,
    }), SHAFTS); this.shafts.frustumCulled = false; this.shafts.renderOrder = 5;
    const g = new T.BufferGeometry(), at = new Float32Array(DUST * 3); let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < at.length; i++) at[i] = rnd(); g.setAttribute('position', new T.BufferAttribute(at, 3));
    this.dust = new T.Points(g, new T.ShaderMaterial({
      uniforms: { uRib, uLamp, uDist, uTime: this.time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `uniform float uRib, uDist, uTime; varying float vA; void main() { vec3 q = position; float z = 5.0 - fract(q.z - uDist * 0.0454545 + uTime * 0.006) * 24.0, dz = abs(fract((z - uRib) / ${RIB}.0 + 0.5) - 0.5) * ${RIB}.0; vec4 p = viewMatrix * vec4((q.x - 0.5) * 8.0 + sin(uTime * 0.4 + q.y * 40.0) * 0.4, 0.2 + fract(q.y + sin(uTime * 0.13 + q.x * 30.0) * 0.05) * 4.6, z, 1.0); float far = -p.z; vA = smoothstep(1.2, 3.0, far) * smoothstep(20.0, 9.0, far) * (0.12 + 0.88 / (1.0 + dz * dz)); gl_Position = projectionMatrix * p; gl_PointSize = clamp(projectionMatrix[1][1] * 14.0 / far, 1.0, 7.0) * (0.5 + q.x); }`,
      fragmentShader: `uniform vec3 uLamp; varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uLamp * (max(0.0, 1.0 - d) * vA * 0.4), 1.0); }`,
    })); this.dust.frustumCulled = false; this.dust.renderOrder = 6; this.group.add(this.shafts, this.dust);
  }
  show(on: boolean, now: number) { this.group.visible = on; this.time.value = now; }
}
