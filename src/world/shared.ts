import { type DataTexture, Vector2, Vector3 } from 'three';
import { TERRAIN_CENTER, TERRAIN_SIZE } from '../config';
import { MAP_SIZE } from './textures';

/** Where the sun is, from the ground; the shadow-casting light sits along it. */
export const SUN_OFFSET = new Vector3(120, 180, 60);
export const SUN_DIRECTION = SUN_OFFSET.clone().normalize();

/** The uniforms the ground, sky and water share. */
export function sharedUniforms(map: DataTexture, noise: DataTexture) {
  return {
    uTerrain: { value: map },
    uNoise: { value: noise },
    uTime: { value: 0 },
    uMapMin: { value: new Vector2(TERRAIN_CENTER.x - TERRAIN_SIZE / 2, TERRAIN_CENTER.z - TERRAIN_SIZE / 2) },
    uSun: { value: SUN_DIRECTION },
  };
}
export type Shared = ReturnType<typeof sharedUniforms>;

/** Shader code to look up the terrain map at a world (x, z). */
export const MAP_UV = /* glsl */ `
  uniform sampler2D uTerrain;
  uniform vec2 uMapMin;
  vec2 mapUv(vec2 xz) {
    return ((xz - uMapMin) / ${TERRAIN_SIZE.toFixed(1)}) * ${((MAP_SIZE - 1) / MAP_SIZE).toFixed(8)} + ${(0.5 / MAP_SIZE).toFixed(8)};
  }`;
