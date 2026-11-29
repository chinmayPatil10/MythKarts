import { Color, MeshLambertMaterial } from 'three';
import { ROAD_HALF_WIDTH, WATER_LEVEL } from '../config';
import { MAP_UV, type Shared } from './shared';

const COLOURS = {
  cGrassA: 0x86d957, cGrassB: 0x4fb04a, cGrassC: 0xb5dc5a, cSand: 0xe8c98a, cWetSand: 0xb09263,
  cRockA: 0xc4bba9, cRockB: 0xa09488, cRockC: 0xd3c4a4, cSnow: 0xffffff,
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

        vec3 grass = mix(cGrassA, cGrassB, smoothstep(0.38, 0.66, big.r));
        grass = mix(grass, cGrassC, smoothstep(0.55, 0.75, mid.a) * 0.7);
        grass *= (0.88 + 0.24 * fine.b) * (0.95 + 0.1 * mid.g);

        // gentle layers on the cliffs: bands by height, wobbled by noise
        float band = h * 0.1 + mid.r * 2.0;
        vec3 rock = mix(cRockA, cRockB, smoothstep(0.25, 0.75, abs(fract(band) - 0.5) * 2.0) * 0.7);
        rock = mix(rock, cRockC, smoothstep(0.65, 0.85, fract(band * 0.37)) * 0.6);
        rock *= 0.92 + 0.16 * fine.g;

        float rockAmount = smoothstep(0.19, 0.31, steep + (mid.g - 0.5) * 0.1);
        vec3 ground = mix(grass, rock, rockAmount);

        float shoulder = 1.0 - smoothstep(${n(ROAD_HALF_WIDTH + 3)}, ${n(ROAD_HALF_WIDTH + 9)}, info.a + (fine.g - 0.5) * 5.0);
        float beach = 1.0 - smoothstep(${n(WATER_LEVEL + 0.7)}, ${n(WATER_LEVEL + 2)}, h + (mid.g - 0.5) * 1.6);
        vec3 sand = mix(cWetSand, cSand, smoothstep(${n(WATER_LEVEL - 0.1)}, ${n(WATER_LEVEL + 0.8)}, h)) * (0.92 + 0.16 * fine.b);
        ground = mix(ground, sand, max(shoulder, beach));
        ground = mix(ground, cSnow, smoothstep(180.0, 215.0, h + (mid.r - 0.5) * 40.0) * (1.0 - rockAmount * 0.5));
        diffuseColor.rgb = ground;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec3 bumped = normalize(smoothN + vec3(fine.r - 0.5, 0.0, fine.a - 0.5) * (0.2 + rockAmount * 0.45));
        normal = normalize((viewMatrix * vec4(bumped, 0.0)).xyz);`);
  };
  return material;
}
