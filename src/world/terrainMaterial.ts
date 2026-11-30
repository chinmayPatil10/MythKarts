import { Color, MeshLambertMaterial } from 'three';
import { ROAD_HALF_WIDTH, WATER_LEVEL } from '../config';
import { MAP_UV, type Shared } from './shared';

const COLOURS = {
  cGrassA: 0x78c94a, cGrassB: 0x46a349, cGrassC: 0xaed65a, cVerge: 0x3f9142, cSand: 0xefd9a2, cWetSand: 0xb59a6c,
  cRockA: 0xc9b9a4, cRockB: 0xa58f82, cRockC: 0xe0cdaa, cSnow: 0xffffff,
};
const n = (v: number) => v.toFixed(2);

/** Grass, rock, sand and snow blended per pixel, lit by the smooth slope from the terrain map. */
export function terrainMaterial(shared: Shared): MeshLambertMaterial {
  const material = new MeshLambertMaterial();
  material.name = 'terrain';
  const colours = Object.fromEntries(Object.entries(COLOURS).map(([name, hex]) => [name, { value: new Color(hex) }]));
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, colours);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld;
        uniform sampler2D uNoise;
        uniform vec3 ${Object.keys(COLOURS).join(', ')};
        ${MAP_UV}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 info = texture2D(uTerrain, mapUv(vWorld.xz));
        vec3 smoothN = vec3(info.g, sqrt(max(1.0 - info.g * info.g - info.b * info.b, 0.0)), info.b);
        vec4 big = texture2D(uNoise, vWorld.xz / 310.0);
        vec4 mid = texture2D(uNoise, vWorld.xz / 47.0);
        vec4 fine = texture2D(uNoise, vWorld.xz / 9.0);
        float h = vWorld.y;
        float steep = 1.0 - smoothN.y;

        // large meadow patches with soft but definite edges, and only a little grain
        vec3 grass = mix(cGrassA, cGrassB, smoothstep(0.46, 0.54, big.r + (mid.g - 0.5) * 0.12));
        grass = mix(grass, cGrassC, smoothstep(0.60, 0.66, mid.a) * 0.55);
        grass *= 0.96 + 0.08 * fine.b;

        // layered cliffs: three clean tones by height
        float band = h * 0.09 + mid.r * 1.2;
        vec3 rock = mix(cRockA, cRockB, smoothstep(0.46, 0.54, fract(band)));
        rock = mix(rock, cRockC, smoothstep(0.76, 0.80, fract(band * 0.41)));
        rock *= 0.96 + 0.08 * fine.g;

        float rockAmount = smoothstep(0.21, 0.27, steep + (mid.g - 0.5) * 0.08);
        vec3 ground = mix(grass, rock, rockAmount);

        // beside the road: a thin sandy edge, then a darker mown verge
        float edge = info.a + (fine.g - 0.5) * 1.6;
        float verge = 1.0 - smoothstep(${n(ROAD_HALF_WIDTH + 9)}, ${n(ROAD_HALF_WIDTH + 10)}, info.a);
        ground = mix(ground, cVerge, verge * (1.0 - rockAmount) * 0.55);
        float shoulder = 1.0 - smoothstep(${n(ROAD_HALF_WIDTH + 3.6)}, ${n(ROAD_HALF_WIDTH + 4.6)}, edge);
        float beach = 1.0 - smoothstep(${n(WATER_LEVEL + 1)}, ${n(WATER_LEVEL + 1.5)}, h + (mid.g - 0.5) * 0.9);
        vec3 sand = mix(cWetSand, cSand, smoothstep(${n(WATER_LEVEL - 0.1)}, ${n(WATER_LEVEL + 0.8)}, h)) * (0.96 + 0.08 * fine.b);
        ground = mix(ground, sand, max(shoulder, beach));
        ground = mix(ground, cSnow, smoothstep(180.0, 215.0, h + (mid.r - 0.5) * 40.0) * (1.0 - rockAmount * 0.5));
        diffuseColor.rgb = ground;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec3 bumped = normalize(smoothN + vec3(fine.r - 0.5, 0.0, fine.a - 0.5) * (0.05 + rockAmount * 0.18));
        normal = normalize((viewMatrix * vec4(bumped, 0.0)).xyz);`);
  };
  return material;
}
