import { Color, Mesh, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';
import { TERRAIN_CENTER, TERRAIN_SIZE, WATER_LEVEL } from '../config';
import { MAP_UV, type Shared } from './shared';

/** One flat plane at the water level over the whole terrain: ripples, depth, glints and shore foam. */
export function createWaterSurface(shared: Shared): Mesh {
  const material = new ShaderMaterial({
    transparent: true, fog: true,
    uniforms: UniformsUtils.clone(UniformsLib.fog),
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mvPosition = viewMatrix * vec4(vWorld, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform sampler2D uNoise;
      uniform float uTime;
      uniform vec3 uSun, cDeep, cShallow, cSky;
      varying vec3 vWorld;
      ${MAP_UV}
      void main() {
        vec2 p = vWorld.xz;
        vec4 a = texture2D(uNoise, p / 38.0 + vec2(uTime * 0.012, uTime * 0.005));
        vec4 b = texture2D(uNoise, p / 15.0 - vec2(uTime * 0.017, -uTime * 0.009));
        vec3 n = normalize(vec3((a.g - 0.5) + (b.a - 0.5) * 0.7, 2.6, (a.a - 0.5) + (b.g - 0.5) * 0.7));
        vec3 v = normalize(cameraPosition - vWorld);
        float depth = ${WATER_LEVEL.toFixed(1)} - texture2D(uTerrain, mapUv(p)).r;
        float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 col = mix(cShallow, cDeep, smoothstep(0.3, 4.0, depth));
        col = mix(col, cSky, clamp(fresnel * 0.85 + 0.08, 0.0, 1.0));
        col += vec3(1.0, 0.95, 0.8) * pow(max(dot(reflect(-uSun, n), v), 0.0), 90.0) * 0.9;
        float foam = (1.0 - smoothstep(0.0, 0.75, depth)) * smoothstep(0.35, 0.6, b.b + 0.25 * sin(depth * 14.0 - uTime * 2.0));
        col = mix(col, vec3(1.0), foam * 0.85);
        gl_FragColor = vec4(col, mix(0.65, 0.95, smoothstep(0.0, 2.5, depth)) + foam * 0.2);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  // the shared values are used as they are, so one clock drives everything
  Object.assign(material.uniforms, shared, {
    cDeep: { value: new Color(0x1173b8) }, cShallow: { value: new Color(0x4fd8d8) }, cSky: { value: new Color(0xa8dcff) },
  });
  const mesh = new Mesh(new PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE).rotateX(-Math.PI / 2), material);
  mesh.position.set(TERRAIN_CENTER.x, WATER_LEVEL, TERRAIN_CENTER.z);
  mesh.name = 'water';
  mesh.renderOrder = 1; // after the opaque ground and sky
  return mesh;
}
