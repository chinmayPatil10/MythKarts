import { CatmullRomCurve3, Vector3 } from 'three';
import { WATER_LEVEL } from '../config';
import { fbm2D, valueNoise2D } from '../core/noise';
import type { TrackModel } from '../track/trackModel';

export type WaterModel = {
  level: number;
  /** Signed horizontal distance (m) to the nearest water edge; negative inside water. */
  sdf(x: number, z: number): number;
};

/** Samples closer to water than this are carried by the bridge. */
export const BRIDGE_REACH = 18;

const LAKE = { x: 40, z: 300, radius: 130 };
const POND = { x: 130, z: -230, radius: 70 };
const RIVER_POINTS: [number, number][] = [[40, 170], [70, 80], [90, -14], [110, -110], [130, -230]];
const RIVER_HALF_WIDTH = 14;

export function buildWater(seed: number): WaterModel {
  const n = valueNoise2D(seed ^ 0x5eed);
  const curve = new CatmullRomCurve3(RIVER_POINTS.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal');
  const count = Math.ceil(curve.getLength() / 4);
  const pts = curve.getSpacedPoints(count);
  const xs = Float64Array.from(pts, (p) => p.x), zs = Float64Array.from(pts, (p) => p.z);

  const riverDist = (x: number, z: number) => {
    let best = Infinity;
    for (let i = 0; i < xs.length - 1; i++) {
      const ax = xs[i], az = zs[i], dx = xs[i + 1] - ax, dz = zs[i + 1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      const ex = ax + dx * t - x, ez = az + dz * t - z, d2 = ex * ex + ez * ez;
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  };

  return {
    level: WATER_LEVEL,
    sdf(x, z) {
      const lake = Math.hypot(x - LAKE.x, z - LAKE.z) - (LAKE.radius + 15 * fbm2D(n, x / 80, z / 80, 3));
      const pond = Math.hypot(x - POND.x, z - POND.z) - (POND.radius + 10 * fbm2D(n, x / 60 + 31, z / 60, 3));
      const river = riverDist(x, z) - (RIVER_HALF_WIDTH + 2 * fbm2D(n, x / 50 - 17, z / 50, 2));
      return Math.min(lake, pond, river);
    },
  };
}

/** The one contiguous run of track samples within `reach` of water. Throws unless there is exactly one. */
export function bridgeSpan(track: TrackModel, water: WaterModel, reach = BRIDGE_REACH): { start: number; end: number } {
  const near = track.samples.map((s) => water.sdf(s.pos.x, s.pos.z) < reach);
  const starts: number[] = [];
  near.forEach((f, i) => { if (f && !near[(i - 1 + near.length) % near.length]) starts.push(i); });
  if (starts.length !== 1) throw new Error(`expected one river crossing, found ${starts.length}`);
  let end = starts[0];
  while (near[(end + 1) % near.length] && end + 1 < near.length) end++;
  return { start: starts[0], end };
}
