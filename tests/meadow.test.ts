import { type InstancedMesh, Matrix4, Scene, Vector3 } from 'three';
import { CURB_WIDTH, ROAD_HALF_WIDTH, WATER_LEVEL, WORLD_SEED } from '../src/config';
import { QUALITY } from '../src/platform/quality';
import { createMeadow } from '../src/scenery/meadow';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { buildWater } from '../src/terrain/water';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';
import { buildWorld } from '../src/world/world';

const track = buildTrack(OLYMPUS_POINTS), road = buildRoadField(track), h = buildHeightField(road, WORLD_SEED, buildWater(WORLD_SEED));
const meadow = createMeadow(track, h, road, WORLD_SEED);
const meshes = meadow.children as InstancedMesh[];
const count = (kind: string) => meshes.filter((m) => m.name.startsWith(kind)).reduce((n, m) => n + m.count, 0);

test('grass, flowers and bushes in four batches each', () => {
  expect(meshes.length).toBe(12);
  expect(count('grass')).toBeGreaterThan(6000); expect(count('flowers')).toBeGreaterThan(1200); expect(count('bush')).toBeGreaterThan(200);
  expect(meshes.reduce((n, m) => n + (m.geometry.getAttribute('position').count / 3) * m.count, 0)).toBeLessThan(130_000);
});
test('plants stand on dry ground beside the road, never on it', () => {
  const m = new Matrix4(), p = new Vector3();
  for (const mesh of meshes) for (let i = 0; i < mesh.count; i += 7) {
    mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m);
    expect(road.distance(p.x, p.z)).toBeGreaterThanOrEqual(ROAD_HALF_WIDTH + CURB_WIDTH + 1.5);
    expect(road.distance(p.x, p.z)).toBeLessThan(75);
    expect(p.y).toBeGreaterThan(WATER_LEVEL + 1);
    expect(Math.abs(p.y - h.heightAt(p.x, p.z))).toBeLessThan(0.01);
  }
});
test('slow machines hide the meadow', () => {
  expect(QUALITY.map((q) => q.meadow)).toEqual([true, true, true, false, false, false]);
  const scene = new Scene(), world = buildWorld(scene), group = scene.getObjectByName('meadow')!;
  world.setMeadow(false); expect(group.visible).toBe(false); world.setMeadow(true); expect(group.visible).toBe(true);
});
test('bushes stand behind the walls, so that no kart drives through one', () => {
  const m = new Matrix4(), p = new Vector3();
  for (const mesh of meshes.filter((x) => x.name.startsWith('bush'))) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m);
    expect(road.distance(p.x, p.z)).toBeGreaterThanOrEqual(25);
  }
});
