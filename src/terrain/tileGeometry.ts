import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { PALETTE, ROAD_HALF_WIDTH, WATER_LEVEL } from '../config';
import type { HeightField } from './heightField';
import type { RoadField } from './roadField';

export const SKIRT_DEPTH = 4;
const SNOW_LINE = 200;
const ROCK_SLOPE = 0.7;
/** Shores and lake beds below this are sand. */
const SAND_LINE = WATER_LEVEL + 1.2;

const COLOURS = {
  dirt: new Color().setHex(PALETTE.dirt),
  snow: new Color().setHex(PALETTE.snow),
  rock: new Color().setHex(PALETTE.rock),
  grassDark: new Color().setHex(PALETTE.grassDark),
  grass: new Color().setHex(PALETTE.grass),
};

/** Terrain colour rules, first match wins. Returns a shared Color: copy it before mutating. */
export function colourFor(height: number, slope: number, roadDist: number, noise: number): Color {
  if (roadDist < ROAD_HALF_WIDTH + 6) return COLOURS.dirt;
  if (height < SAND_LINE) return COLOURS.dirt;
  if (height > SNOW_LINE) return COLOURS.snow;
  if (slope > ROCK_SLOPE) return COLOURS.rock;
  if (noise > 0.2) return COLOURS.grassDark;
  return COLOURS.grass;
}

export function pickSegments(distanceToCamera: number): 64 | 32 | 16 {
  if (distanceToCamera < 400) return 64;
  if (distanceToCamera < 900) return 32;
  return 16;
}

/** Cheap hash in [-1, 1] for grass patch variation per face (deterministic in position). */
function patchNoise(x: number, z: number): number {
  const s = Math.sin(x * 0.0123 + z * 0.0317) * 0.6 + Math.sin(x * 0.041 - z * 0.027) * 0.4;
  return s;
}

/**
 * One terrain tile in world coordinates: a (segments+1)^2 height grid, triangulated
 * non-indexed (for flat shading) with a colour per face, plus a skirt hanging
 * SKIRT_DEPTH below every edge vertex to hide cracks between detail levels.
 */
export function buildTileGeometry(
  h: HeightField, road: RoadField, originX: number, originZ: number, size: number, segments: number,
): BufferGeometry {
  const n = segments + 1, step = size / segments;
  const ys = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) ys[j * n + i] = h.heightAt(originX + i * step, originZ + j * step);

  const triCount = segments * segments * 2 + 4 * segments * 2;
  const pos = new Float32Array(triCount * 9), col = new Float32Array(triCount * 9);
  let v = 0;
  const pushTri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, c: Color) => {
    pos.set([ax, ay, az, bx, by, bz, cx, cy, cz], v);
    for (let k = 0; k < 3; k++) { col[v + k * 3] = c.r; col[v + k * 3 + 1] = c.g; col[v + k * 3 + 2] = c.b; }
    v += 9;
  };
  const faceColour = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => {
    // slope of the triangle's plane: |horizontal normal| / normal.y
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az;
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const slope = Math.hypot(nx, nz) / Math.max(Math.abs(ny), 1e-6);
    const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3;
    return colourFor(my, slope, road.distance(mx, mz), patchNoise(mx, mz));
  };
  const face = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) =>
    pushTri(ax, ay, az, bx, by, bz, cx, cy, cz, faceColour(ax, ay, az, bx, by, bz, cx, cy, cz));

  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const x0 = originX + i * step, x1 = x0 + step, z0 = originZ + j * step, z1 = z0 + step;
      const a = ys[j * n + i], b = ys[j * n + i + 1], c = ys[(j + 1) * n + i], d = ys[(j + 1) * n + i + 1];
      // counter-clockwise seen from above (+Y), so normals point up
      face(x0, a, z0, x0, c, z1, x1, b, z0);
      face(x1, b, z0, x0, c, z1, x1, d, z1);
    }
  }

  // Skirts: a vertical quad below each edge segment, coloured like rock.
  const skirt = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    pushTri(x0, y0, z0, x1, y1, z1, x0, y0 - SKIRT_DEPTH, z0, COLOURS.rock);
    pushTri(x1, y1, z1, x1, y1 - SKIRT_DEPTH, z1, x0, y0 - SKIRT_DEPTH, z0, COLOURS.rock);
  };
  const last = segments;
  for (let k = 0; k < segments; k++) {
    const p0 = originX + k * step, p1 = p0 + step, q0 = originZ + k * step, q1 = q0 + step;
    skirt(p0, ys[k], originZ, p1, ys[k + 1], originZ); // north edge (z = origin)
    skirt(p1, ys[last * n + k + 1], originZ + size, p0, ys[last * n + k], originZ + size); // south edge
    skirt(originX, ys[(k + 1) * n], q1, originX, ys[k * n], q0); // west edge
    skirt(originX + size, ys[k * n + last], q0, originX + size, ys[(k + 1) * n + last], q1); // east edge
  }

  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
