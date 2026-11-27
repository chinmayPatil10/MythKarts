import { Mesh, Vector3 } from 'three';
import { buildTrack } from '../src/track/trackModel';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildRoadField } from '../src/terrain/roadField';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadGeometry, createRoadMeshes } from '../src/track/roadMesh';
import { buildWater, bridgeSpan } from '../src/terrain/water';
import { WORLD_SEED, ROAD_HALF_WIDTH, CURB_WIDTH } from '../src/config';

const track = buildTrack(OLYMPUS_POINTS), road = buildRoadField(track), h = buildHeightField(road, WORLD_SEED);

test('road surface is above the terrain everywhere', () => {
  const g = buildRoadGeometry(track, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.02, 12), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 7) expect(p.getY(i)).toBeGreaterThan(h.heightAt(p.getX(i), p.getZ(i)));
});
test('curbs are above the terrain too', () => {
  const g = buildRoadGeometry(track, ROAD_HALF_WIDTH, ROAD_HALF_WIDTH + CURB_WIDTH, 0.05, 4), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 5) expect(p.getY(i)).toBeGreaterThan(h.heightAt(p.getX(i), p.getZ(i)));
});
test('road closes the loop', () => {
  const g = buildRoadGeometry(track, -9, 9, 0.02, 12), p = g.getAttribute('position');
  expect(p.getX(0)).toBeCloseTo(p.getX(p.count - 2), 3); expect(p.getZ(0)).toBeCloseTo(p.getZ(p.count - 2), 3);
});
test('faces point up and uv.v runs with distance', () => {
  const g = buildRoadGeometry(track, -9, 9, 0.02, 12);
  const n = g.getAttribute('normal'), uv = g.getAttribute('uv');
  for (let i = 0; i < n.count; i += 11) expect(n.getY(i)).toBeGreaterThan(0.9);
  expect(uv.getY(uv.count - 1)).toBeCloseTo(track.length / 12, 3);
});
test('createRoadMeshes builds the road and two curbs headless', () => {
  const group = createRoadMeshes(track);
  expect(group.children.filter((c) => c instanceof Mesh)).toHaveLength(3);
  const box = (group.children[0] as Mesh).geometry; box.computeBoundingBox();
  expect(box.boundingBox!.containsPoint(new Vector3(0, 0.02, 0))).toBe(true);
});

test('bridge span: road and curbs stay above the terrain at full resolution', () => {
  const span = bridgeSpan(track, buildWater(WORLD_SEED));
  const n = track.samples.length;
  for (const [inner, outer, lift] of [[-ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.02], [ROAD_HALF_WIDTH, ROAD_HALF_WIDTH + CURB_WIDTH, 0.05], [-ROAD_HALF_WIDTH - CURB_WIDTH, -ROAD_HALF_WIDTH, 0.05]]) {
    const p = buildRoadGeometry(track, inner, outer, lift, 4).getAttribute('position');
    for (let i = span.start - 30; i <= span.end + 30; i++) {
      const k = ((i % n) + n) % n;
      for (const v of [k * 2, k * 2 + 1]) expect(p.getY(v)).toBeGreaterThan(h.heightAt(p.getX(v), p.getZ(v)));
    }
  }
});
