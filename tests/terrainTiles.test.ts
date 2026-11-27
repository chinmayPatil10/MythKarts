import { BufferGeometry, MeshBasicMaterial, Mesh, Vector3 } from 'three';
import { buildTrack } from '../src/track/trackModel';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildRoadField } from '../src/terrain/roadField';
import { buildHeightField } from '../src/terrain/heightField';
import { buildTileGeometry, colourFor, pickSegments } from '../src/terrain/tileGeometry';
import { TerrainTiles } from '../src/terrain/terrainTiles';
import { WORLD_SEED, TERRAIN_CENTER, TILE_SIZE, WATER_LEVEL } from '../src/config';

const track = buildTrack(OLYMPUS_POINTS), road = buildRoadField(track), h = buildHeightField(road, WORLD_SEED);

/** Top-surface height of the vertex at (x, z): the highest vertex there, so skirts are ignored. */
function edgeHeight(g: BufferGeometry, x: number, z: number): number {
  const p = g.getAttribute('position'); let best = -Infinity;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - x) < 1e-3 && Math.abs(p.getZ(i) - z) < 1e-3) best = Math.max(best, p.getY(i));
  if (best === -Infinity) throw new Error(`no vertex at ${x},${z}`);
  return best;
}

test('LOD thresholds', () => { expect(pickSegments(100)).toBe(64); expect(pickSegments(500)).toBe(32); expect(pickSegments(2000)).toBe(16); });
test('neighbouring tiles share edge heights', () => {
  const a = buildTileGeometry(h, road, 0, 0, 256, 32), b = buildTileGeometry(h, road, 256, 0, 256, 32);
  for (const z of [0, 64, 128, 192, 256]) {
    expect(edgeHeight(a, 256, z)).toBeCloseTo(edgeHeight(b, 256, z), 5);
    expect(edgeHeight(a, 256, z)).toBeCloseTo(h.heightAt(256, z), 3);
  }
});
test('skirts hang 4 m below the edge', () => {
  const g = buildTileGeometry(h, road, 0, 0, 256, 16), p = g.getAttribute('position');
  let lowest = Infinity;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 1e-3 && Math.abs(p.getZ(i) - 128) < 1e-3) lowest = Math.min(lowest, p.getY(i));
  expect(lowest).toBeCloseTo(h.heightAt(0, 128) - 4, 3);
});
test('geometry is non-indexed with a colour per vertex', () => {
  const g = buildTileGeometry(h, road, 0, 0, 256, 16);
  expect(g.index).toBeNull();
  expect(g.getAttribute('color').count).toBe(g.getAttribute('position').count);
  // 16x16 cells x 2 triangles + 4 edges x 16 skirt quads x 2 triangles
  expect(g.getAttribute('position').count).toBe((16 * 16 * 2 + 4 * 16 * 2) * 3);
});
test('colour rules', () => {
  expect(colourFor(250, 0.1, 500, 0).getHexString()).toBe('ffffff');
  expect(colourFor(20, 0.9, 500, 0).getHexString()).toBe('b8b2a7');
  expect(colourFor(20, 0.1, 10, 0).getHexString()).toBe('d9b77a');
  expect(colourFor(20, 0.1, 500, 0.5).getHexString()).toBe('6cc551');
  expect(colourFor(20, 0.1, 500, 0).getHexString()).toBe('7bd35a');
});
test('shores are sand', () => { expect(colourFor(WATER_LEVEL + 0.5, 0.1, 500, 0).getHexString()).toBe('d9b77a'); });
// About 10-20 ms on an idle laptop; the wide limit keeps a busy machine from failing it.
test('a 64-segment tile builds in under 1 s', () => {
  const t0 = performance.now(); buildTileGeometry(h, road, 0, 0, 256, 64); expect(performance.now() - t0).toBeLessThan(1000);
});
test('tile grid covers the terrain and refines near the camera', () => {
  const tiles = new TerrainTiles(h, road, new MeshBasicMaterial());
  expect(tiles.group.children.length).toBe(64);
  const cam = new Vector3(TERRAIN_CENTER.x, 200, TERRAIN_CENTER.z);
  tiles.update(cam);
  const counts = (tiles.group.children as Mesh[]).map((m) => m.geometry.getAttribute('position').count);
  const d = (m: Mesh) => (m.userData.center as Vector3).distanceTo(cam);
  const nearest = (tiles.group.children as Mesh[]).reduce((a, m) => (d(m) < d(a) ? m : a));
  expect(nearest.geometry.getAttribute('position').count).toBe(Math.max(...counts));
  const g = nearest.geometry; tiles.update(cam);
  expect(nearest.geometry).toBe(g); // no rebuild when the segment count is unchanged
  expect(TILE_SIZE * 8).toBe(2048);
});
