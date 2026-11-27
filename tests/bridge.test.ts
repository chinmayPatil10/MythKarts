import { Mesh } from 'three';
import { buildTrack } from '../src/track/trackModel';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildRoadField } from '../src/terrain/roadField';
import { buildHeightField } from '../src/terrain/heightField';
import { buildWater, bridgeSpan } from '../src/terrain/water';
import { createBridge } from '../src/track/bridgeMesh';
import { WORLD_SEED, WATER_LEVEL, ROAD_HALF_WIDTH, CURB_WIDTH } from '../src/config';

const track = buildTrack(OLYMPUS_POINTS), water = buildWater(WORLD_SEED);
const h = buildHeightField(buildRoadField(track), WORLD_SEED, water);
const bridge = createBridge(track, h, water), span = bridgeSpan(track, water);
const mid = track.samples[(span.start + span.end) >> 1];

test('the bridge is at most 3 draw calls', () => expect(bridge.children.filter((c) => c instanceof Mesh).length).toBeLessThanOrEqual(3));
test('deck clears the water by at least 2.5 m mid-span', () => {
  expect(mid.pos.y - 1.2 - WATER_LEVEL).toBeGreaterThanOrEqual(2.5);
});
test('the deck covers every sample where the ground falls away under the road', () => {
  let any = false;
  track.samples.forEach((s, i) => {
    for (const off of [-ROAD_HALF_WIDTH - CURB_WIDTH, 0, ROAD_HALF_WIDTH + CURB_WIDTH]) {
      if (h.heightAt(s.pos.x + s.normal.x * off, s.pos.z + s.normal.z * off) < s.pos.y - 1.2) {
        any = true; expect(i).toBeGreaterThanOrEqual(span.start - 3); expect(i).toBeLessThanOrEqual(span.end + 3);
      }
    }
  });
  expect(any).toBe(true);
});
test('piers stand in the river bed', () => {
  const cream = bridge.getObjectByName('bridge-cream') as Mesh; cream.geometry.computeBoundingBox();
  expect(cream.geometry.boundingBox!.min.y).toBeLessThan(WATER_LEVEL);
});
test('railings run along both sides at rail height', () => {
  const white = bridge.getObjectByName('bridge-white') as Mesh;
  const p = white.geometry.getAttribute('position'); let left = false, right = false;
  const guess = (span.start + span.end) >> 1;
  for (let i = 0; i < p.count; i++) {
    const lat = track.lateral(p.getX(i), p.getZ(i), track.nearestIndex(p.getX(i), p.getZ(i), guess));
    if (lat > ROAD_HALF_WIDTH + CURB_WIDTH) left = true;
    if (lat < -ROAD_HALF_WIDTH - CURB_WIDTH) right = true;
  }
  expect(left && right).toBe(true);
  white.geometry.computeBoundingBox(); expect(white.geometry.boundingBox!.max.y).toBeGreaterThan(mid.pos.y + 1);
});
test('nothing orange covers the road or curbs (the girder lip sits outside them)', () => {
  const orange = bridge.getObjectByName('bridge-orange') as Mesh, p = orange.geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const k = track.nearestIndex(p.getX(i), p.getZ(i), (span.start + span.end) >> 1);
    if (Math.abs(track.lateral(p.getX(i), p.getZ(i), k)) < ROAD_HALF_WIDTH + CURB_WIDTH - 0.05)
      expect(p.getY(i)).toBeLessThanOrEqual(track.samples[k].pos.y + 0.02);
  }
});
