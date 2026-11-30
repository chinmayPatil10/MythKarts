import { TERRAIN_CENTER, TERRAIN_SIZE } from '../config';
import type { TrackModel } from '../track/trackModel';

export type RoadField = {
  /** Horizontal distance to the nearest track sample, capped at the field radius. */
  distance(x: number, z: number): number;
  /** Height (y) of the nearest track sample. */
  roadHeight(x: number, z: number): number;
};

export type RoadFieldOptions = { cell: number; radius: number; center: { x: number; z: number }; size: number };

/**
 * Grid of distance-to-road and road height, built by stamping each track sample
 * onto the grid nodes within `radius`. Queries interpolate bilinearly.
 */
export function buildRoadField(
  track: TrackModel,
  // the radius reaches past where the ground has blended back to nature
  opts: RoadFieldOptions = { cell: 4, radius: 90, center: TERRAIN_CENTER, size: TERRAIN_SIZE },
): RoadField {
  const { cell, radius, center, size } = opts;
  const cells = Math.round(size / cell);
  const nodes = cells + 1; // nodes per side, so interpolation covers the whole square
  const minX = center.x - size / 2, minZ = center.z - size / 2;
  const dist = new Float32Array(nodes * nodes).fill(radius);
  const height = new Float32Array(nodes * nodes);
  const reach = Math.ceil(radius / cell);
  const r2 = radius * radius;

  for (const s of track.samples) {
    const ci = Math.round((s.pos.x - minX) / cell), cj = Math.round((s.pos.z - minZ) / cell);
    for (let j = Math.max(0, cj - reach); j <= Math.min(nodes - 1, cj + reach); j++) {
      const dz = minZ + j * cell - s.pos.z;
      for (let i = Math.max(0, ci - reach); i <= Math.min(nodes - 1, ci + reach); i++) {
        const dx = minX + i * cell - s.pos.x, d2 = dx * dx + dz * dz;
        if (d2 >= r2) continue;
        const k = j * nodes + i, d = Math.sqrt(d2);
        if (d < dist[k]) { dist[k] = d; height[k] = s.pos.y; }
      }
    }
  }

  // Unstamped nodes take the height of the nearest stamped node in their row/column
  // sweep so edge and far-field height queries are sensible rather than 0.
  fillFarHeights(height, dist, nodes, radius);

  const sample = (arr: Float32Array, x: number, z: number) => {
    const gx = Math.min(Math.max((x - minX) / cell, 0), cells), gz = Math.min(Math.max((z - minZ) / cell, 0), cells);
    const i = Math.min(Math.floor(gx), cells - 1), j = Math.min(Math.floor(gz), cells - 1);
    const fx = gx - i, fz = gz - j, k = j * nodes + i;
    const a = arr[k], b = arr[k + 1], c = arr[k + nodes], d = arr[k + nodes + 1];
    return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
  };
  const inside = (x: number, z: number) => x >= minX && x <= minX + size && z >= minZ && z <= minZ + size;

  return {
    distance: (x, z) => (inside(x, z) ? Math.min(sample(dist, x, z), radius) : radius),
    roadHeight: (x, z) => sample(height, x, z), // clamps to the nearest edge outside the grid
  };
}

/** Two-pass nearest fill (rows, then columns) for nodes no sample reached. */
function fillFarHeights(height: Float32Array, dist: Float32Array, nodes: number, radius: number): void {
  const known = new Uint8Array(nodes * nodes);
  for (let k = 0; k < known.length; k++) known[k] = dist[k] < radius ? 1 : 0;
  const pass = (lineStride: number, stepStride: number) => {
    const filled: number[] = [];
    for (let line = 0; line < nodes; line++) {
      const at = (s: number) => line * lineStride + s * stepStride;
      let last = -1;
      for (let s = 0; s <= nodes; s++) {
        if (s < nodes && !known[at(s)]) continue;
        // fill the gap (last, s) from the nearer known end
        for (let f = last + 1; f < s; f++) {
          const useNext = last < 0 || (s < nodes && s - f < f - last);
          if (last < 0 && s >= nodes) break; // nothing known on this line
          height[at(f)] = useNext ? height[at(s)] : height[at(last)];
          filled.push(at(f));
        }
        last = s;
      }
    }
    for (const k of filled) known[k] = 1;
  };
  pass(nodes, 1); // rows
  pass(1, nodes); // columns
}
