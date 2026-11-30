import {
  DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, Vector3,
} from 'three';
import { TERRAIN_CENTER, TERRAIN_SIZE } from '../config';
import { mulberry32 } from '../core/random';
import type { HeightField } from '../terrain/heightField';
import type { RoadField } from '../terrain/roadField';

/** Texels each way of the terrain map: one every 8 m, which keeps the bake short. */
export const MAP_SIZE = 256;
const NOISE_SIZE = 256;

/** Terrain height, smooth normal (x, z) and road distance over the whole square, baked once. */
export function bakeTerrainMap(heights: HeightField, road: RoadField): DataTexture {
  const n = MAP_SIZE, cell = TERRAIN_SIZE / (n - 1);
  const minX = TERRAIN_CENTER.x - TERRAIN_SIZE / 2, minZ = TERRAIN_CENTER.z - TERRAIN_SIZE / 2;
  const ys = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) ys[j * n + i] = heights.heightAt(minX + i * cell, minZ + j * cell);
  const at = (i: number, j: number) => ys[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  const data = new Uint16Array(n * n * 4), normal = new Vector3();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      normal.set(at(i - 1, j) - at(i + 1, j), 2 * cell, at(i, j - 1) - at(i, j + 1)).normalize();
      const k = (j * n + i) * 4;
      data[k] = DataUtils.toHalfFloat(ys[j * n + i]);
      data[k + 1] = DataUtils.toHalfFloat(normal.x);
      data[k + 2] = DataUtils.toHalfFloat(normal.z);
      data[k + 3] = DataUtils.toHalfFloat(road.distance(minX + i * cell, minZ + j * cell));
    }
  }
  const t = new DataTexture(data, n, n, RGBAFormat, HalfFloatType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Tileable value noise: red coarse, green medium, blue fine, alpha a second medium. */
export function noiseTexture(): DataTexture {
  const n = NOISE_SIZE, data = new Uint8Array(n * n * 4), rng = mulberry32(99);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const layer = (periods: number[]) => {
    const grids = periods.map((p) => Float32Array.from({ length: p * p }, () => rng()));
    return (u: number, v: number) => {
      let sum = 0, amplitude = 1, total = 0;
      grids.forEach((g, octave) => {
        const p = periods[octave], x = u * p, y = v * p, ix = Math.floor(x), iy = Math.floor(y), fx = ease(x - ix), fy = ease(y - iy);
        const q = (a: number, b: number) => g[(b % p) * p + (a % p)];
        const top = q(ix, iy) + (q(ix + 1, iy) - q(ix, iy)) * fx, bottom = q(ix, iy + 1) + (q(ix + 1, iy + 1) - q(ix, iy + 1)) * fx;
        sum += amplitude * (top + (bottom - top) * fy); total += amplitude; amplitude *= 0.55;
      });
      return sum / total;
    };
  };
  const layers = [layer([4, 8, 16, 32]), layer([8, 16, 32, 64]), layer([32, 64, 128]), layer([6, 12, 24, 48])];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++)
    layers.forEach((f, c) => { data[(j * n + i) * 4 + c] = Math.round(f(i / n, j / n) * 255); });
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
