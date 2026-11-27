import { CURB_WIDTH, ROAD_HALF_WIDTH, TERRAIN_CENTER, WATER_LEVEL } from '../config';
import { fbm2D, valueNoise2D } from '../core/noise';
import type { RoadField } from './roadField';
import { BRIDGE_REACH, buildWater, type WaterModel } from './water';

export type HeightField = {
  heightAt(x: number, z: number): number;
  /** Rise over run, central difference over 1 m. */
  slopeAt(x: number, z: number): number;
};

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1);
  return t * t * (3 - 2 * t);
};

/** Polynomial smooth minimum; blends over a band of width k. */
const smin = (a: number, b: number, k: number) => {
  const hh = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - hh * hh * k * 0.25;
};
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

/** Dry land never dips below this, so only the lake, river and pond hold water. */
const DRY_FLOOR = WATER_LEVEL + 1.5;
const SHORE_RISE = 0.3; // terrain rises at most 30 % away from the water
const BED_SLOPE = 0.25, BED_MAX_DEPTH = 6;
/** Beyond this distance from water the river channel no longer cuts under the road. */
const CHANNEL_FADE = 20;

/** Olympus massif centre (summit control point) and spread. */
const MASSIF = { x: 130, z: 610, height: 120, sigma: 380 };
const RING = { height: 260, inner: 700, outer: 1000 };
/** Carve fully flat to just past the curb, blend back to nature by this far out. */
const CARVE_INNER = ROAD_HALF_WIDTH + CURB_WIDTH + 1;
const CARVE_OUTER = ROAD_HALF_WIDTH + 45;
/** Terrain sits this far under the road surface. */
const ROAD_CLEARANCE = 0.3;

export function buildHeightField(road: RoadField, seed: number, water: WaterModel = buildWater(seed)): HeightField {
  const n = valueNoise2D(seed);
  const natural = (x: number, z: number) => {
    const base = 18 * fbm2D(n, x / 220, z / 220, 5) + 6 * fbm2D(n, x / 60, z / 60, 3);
    const mdx = x - MASSIF.x, mdz = z - MASSIF.z;
    const massif = MASSIF.height * Math.exp(-(mdx * mdx + mdz * mdz) / (2 * MASSIF.sigma * MASSIF.sigma));
    const fromCenter = Math.hypot(x - TERRAIN_CENTER.x, z - TERRAIN_CENTER.z);
    const ring = RING.height * smoothstep(RING.inner, RING.outer, fromCenter) * (0.7 + 0.3 * fbm2D(n, x / 300, z / 300, 3));
    return base + massif + ring;
  };
  const shaped = (x: number, z: number, d: number) => {
    const floored = smax(natural(x, z), DRY_FLOOR, 3);
    const cap = d < 0 ? WATER_LEVEL - Math.min(-d * BED_SLOPE, BED_MAX_DEPTH) : WATER_LEVEL + 1 + SHORE_RISE * d;
    return smin(floored, cap, 4);
  };
  const heightAt = (x: number, z: number) => {
    const d = water.sdf(x, z);
    const w = 1 - smoothstep(CARVE_INNER, CARVE_OUTER, road.distance(x, z));
    const nat = shaped(x, z, d);
    const carved = nat + (road.roadHeight(x, z) - ROAD_CLEARANCE - nat) * w;
    // Near water the channel may cut under the road (the bridge carries it), but
    // terrain never rises above the carve, so nothing can poke through the road.
    const g = 1 - smoothstep(BRIDGE_REACH, BRIDGE_REACH + CHANNEL_FADE, d);
    return g > 0 ? carved + (Math.min(carved, nat) - carved) * g : carved;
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
