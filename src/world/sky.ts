import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import type { Shared } from './shared';

/** The colour at the horizon, which the haze fades to. */
export const HAZE = 0xcfe9ff;

/** A dome that follows the view: blue overhead, soft moving clouds and a sun. */
export function createSky(shared: Shared): Mesh {
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { uNoise: shared.uNoise, uTime: shared.uTime, uSun: shared.uSun, cTop: { value: new Color(0x3d9df0) }, cHorizon: { value: new Color(HAZE) } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww; // always at the far plane
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoise;
      uniform float uTime;
      uniform vec3 uSun, cTop, cHorizon;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        vec3 col = mix(cHorizon, cTop, pow(up, 0.55));
        vec2 uv = d.xz / (up + 0.18) * 0.16 + vec2(uTime * 0.002, 0.0);
        float c = texture2D(uNoise, uv).r * 0.72 + texture2D(uNoise, uv * 2.7).g * 0.28;
        float cloud = smoothstep(0.52, 0.66, c) * smoothstep(0.02, 0.16, d.y);
        col = mix(col, mix(vec3(1.0), vec3(0.80, 0.87, 0.97), smoothstep(0.60, 0.80, c)), cloud);
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.9, 0.65) * (pow(s, 600.0) * 1.4 + pow(s, 12.0) * 0.12);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new Mesh(new SphereGeometry(1, 24, 12), material);
  sky.name = 'sky';
  sky.frustumCulled = false;
  sky.renderOrder = 0.5; // after the opaque ground, so covered pixels cost nothing
  return sky;
}
