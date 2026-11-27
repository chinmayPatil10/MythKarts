import { CURB_WIDTH, ROAD_HALF_WIDTH, TERRAIN_CENTER } from '../config';
import { fbm2D, valueNoise2D } from '../core/noise';
import type { RoadField } from './roadField';

export type HeightField = {
  heightAt(x: number, z: number): number;
  /** Rise over run, central difference over 1 m. */
  slopeAt(x: number, z: number): number;
};

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1);
  return t * t * (3 - 2 * t);
};

/** Olympus massif centre (summit control point) and spread. */
const MASSIF = { x: 130, z: 610, height: 120, sigma: 380 };
const RING = { height: 260, inner: 700, outer: 1000 };
/** Carve fully flat to just past the curb, blend back to nature by this far out. */
const CARVE_INNER = ROAD_HALF_WIDTH + CURB_WIDTH + 1;
const CARVE_OUTER = ROAD_HALF_WIDTH + 45;
/** Terrain sits this far under the road surface. */
const ROAD_CLEARANCE = 0.3;

export function buildHeightField(road: RoadField, seed: number): HeightField {
  const n = valueNoise2D(seed);
  const natural = (x: number, z: number) => {
    const base = 18 * fbm2D(n, x / 220, z / 220, 5) + 6 * fbm2D(n, x / 60, z / 60, 3);
    const mdx = x - MASSIF.x, mdz = z - MASSIF.z;
    const massif = MASSIF.height * Math.exp(-(mdx * mdx + mdz * mdz) / (2 * MASSIF.sigma * MASSIF.sigma));
    const fromCenter = Math.hypot(x - TERRAIN_CENTER.x, z - TERRAIN_CENTER.z);
    const ring = RING.height * smoothstep(RING.inner, RING.outer, fromCenter) * (0.7 + 0.3 * fbm2D(n, x / 300, z / 300, 3));
    return base + massif + ring;
  };
  const heightAt = (x: number, z: number) => {
    const w = 1 - smoothstep(CARVE_INNER, CARVE_OUTER, road.distance(x, z));
    const nat = w < 1 ? natural(x, z) : 0;
    return nat + (road.roadHeight(x, z) - ROAD_CLEARANCE - nat) * w;
  };
  return {
    heightAt,
    slopeAt(x, z) {
      const dx = (heightAt(x + 0.5, z) - heightAt(x - 0.5, z));
      const dz = (heightAt(x, z + 0.5) - heightAt(x, z - 0.5));
      return Math.hypot(dx, dz);
    },
  };
}
