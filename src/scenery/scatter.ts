import { TERRAIN_CENTER, TERRAIN_SIZE } from '../config';
import type { HeightField } from '../terrain/heightField';
import type { RoadField } from '../terrain/roadField';

export type Placement = { x: number; y: number; z: number; scale: number; rotY: number };
export type ScatterRules = { minRoadDist: number; maxSlope: number; maxHeight: number; minHeight?: number };

/**
 * Deterministic rejection sampling over the terrain square. Gives up after
 * `count * 20` tries, so it may return fewer than `count` placements.
 */
export function scatter(h: HeightField, road: RoadField, rng: () => number, count: number, rules: ScatterRules): Placement[] {
  const out: Placement[] = [];
  const minX = TERRAIN_CENTER.x - TERRAIN_SIZE / 2, minZ = TERRAIN_CENTER.z - TERRAIN_SIZE / 2;
  for (let tries = 0; tries < count * 20 && out.length < count; tries++) {
    const x = minX + rng() * TERRAIN_SIZE, z = minZ + rng() * TERRAIN_SIZE;
    const scale = 0.7 + rng() * 0.8, rotY = rng() * Math.PI * 2; // drawn every try so the sequence stays stable
    if (road.distance(x, z) < rules.minRoadDist) continue;
    const y = h.heightAt(x, z);
    if (y > rules.maxHeight || y < (rules.minHeight ?? -Infinity)) continue;
    if (h.slopeAt(x, z) > rules.maxSlope) continue;
    out.push({ x, y, z, scale, rotY });
  }
  return out;
}
