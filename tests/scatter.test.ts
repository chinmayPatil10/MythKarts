import { InstancedMesh, Object3D, Vector3 } from 'three';
import { buildTrack } from '../src/track/trackModel';
import { OLYMPUS_POINTS, SUMMIT_POINT_INDEX } from '../src/track/olympus';
import { buildRoadField } from '../src/terrain/roadField';
import { buildHeightField } from '../src/terrain/heightField';
import { scatter } from '../src/scenery/scatter';
import { createProps, TREE_RULES, ROCK_RULES } from '../src/scenery/props';
import { mulberry32 } from '../src/core/random';
import { WORLD_SEED, ROAD_HALF_WIDTH, CURB_WIDTH, WATER_LEVEL } from '../src/config';

const track = buildTrack(OLYMPUS_POINTS), road = buildRoadField(track), h = buildHeightField(road, WORLD_SEED);
const trees = scatter(h, road, mulberry32(WORLD_SEED), 1500, TREE_RULES);
test('places most of what was asked', () => { expect(trees.length).toBeGreaterThan(1200); });
test('never on or beside the road, never on cliffs or snow', () => {
  for (const t of trees) { expect(road.distance(t.x, t.z)).toBeGreaterThanOrEqual(ROAD_HALF_WIDTH + 8);
    expect(h.slopeAt(t.x, t.z)).toBeLessThanOrEqual(0.5); expect(t.y).toBeLessThanOrEqual(180); }
});
test('no tree or rock stands in or at the edge of the water', () => {
  for (const t of trees) expect(t.y).toBeGreaterThanOrEqual(WATER_LEVEL + 2);
  const rocks = scatter(h, road, mulberry32(2), 300, ROCK_RULES);
  expect(rocks.length).toBeGreaterThan(200);
  for (const r of rocks) expect(r.y).toBeGreaterThanOrEqual(WATER_LEVEL + 0.5);
});
test('placements sit on the ground', () => {
  for (const t of trees.slice(0, 50)) expect(t.y).toBeCloseTo(h.heightAt(t.x, t.z), 5);
});
test('same seed, same forest', () => { expect(scatter(h, road, mulberry32(WORLD_SEED), 50, { minRoadDist: 17, maxSlope: 0.5, maxHeight: 180 }))
  .toEqual(scatter(h, road, mulberry32(WORLD_SEED), 50, { minRoadDist: 17, maxSlope: 0.5, maxHeight: 180 })); });
test('gives up instead of looping forever when nothing fits', () => {
  expect(scatter(h, road, mulberry32(1), 100, { minRoadDist: 0, maxSlope: 0.5, maxHeight: -1000 })).toEqual([]);
});

describe('createProps (headless)', () => {
  const props = createProps(track, h, road, WORLD_SEED);
  const instanced = props.children.filter((c): c is InstancedMesh => c instanceof InstancedMesh);
  test('trees and rocks are instanced in at most 4 draw calls', () => {
    expect(instanced.length).toBeLessThanOrEqual(4);
    expect(instanced.reduce((n, m) => n + m.count, 0)).toBeGreaterThan(1200 * 2 + 250);
  });
  test('summit temple stands beside point 6, clear of the road', () => {
    const temple = props.getObjectByName('summit-temple')!;
    const [sx, , sz] = OLYMPUS_POINTS[SUMMIT_POINT_INDEX];
    expect(Math.hypot(temple.position.x - sx, temple.position.z - sz)).toBeLessThan(80);
    expect(road.distance(temple.position.x, temple.position.z)).toBeGreaterThan(ROAD_HALF_WIDTH + CURB_WIDTH + 12);
  });
  test('start arch at sample 0 and four billboards beside the road', () => {
    const arch = props.getObjectByName('start-arch')!;
    expect(arch.position.distanceTo(track.samples[0].pos)).toBeLessThan(0.5);
    const boards: Object3D[] = props.children.filter((c) => c.name.startsWith('billboard-'));
    expect(boards).toHaveLength(4);
    for (const b of boards) {
      const d = road.distance(b.position.x, b.position.z);
      expect(d).toBeGreaterThan(ROAD_HALF_WIDTH + CURB_WIDTH); expect(d).toBeLessThan(33);
      expect(b.position.y).toBeCloseTo(h.heightAt(b.position.x, b.position.z), 3);
    }
  });
  test('billboards face oncoming karts', () => {
    const b = props.getObjectByName('billboard-0')!;
    const i = Math.floor(track.samples.length * 0.06), back = track.samples[(i - 40 + track.samples.length) % track.samples.length].pos;
    const facing = new Vector3(0, 0, 1).applyQuaternion(b.quaternion).setY(0).normalize();
    const toBack = back.clone().sub(b.position).setY(0).normalize();
    expect(facing.dot(toBack)).toBeGreaterThan(0.8);
  });
  test('nothing stands inside the walls', () => {
    expect(TREE_RULES.minRoadDist).toBeGreaterThanOrEqual(25); expect(ROCK_RULES.minRoadDist).toBeGreaterThanOrEqual(25);
    for (let k = 0; k < 4; k++) {
      const b = props.getObjectByName(`billboard-${k}`)!;
      for (const x of [-7, 0, 7]) {
        const p = new Vector3(x, 0, 0).applyQuaternion(b.quaternion).add(b.position);
        expect(road.distance(p.x, p.z)).toBeGreaterThan(23);
      }
      expect(b.position.y).toBeGreaterThan(WATER_LEVEL);
    }
  });
  test('billboards stand near road height, so they can be seen', () => {
    for (let k = 0; k < 4; k++) {
      const b = props.getObjectByName(`billboard-${k}`)!, near = track.samples[track.nearestIndex(b.position.x, b.position.z)];
      expect(Math.abs(b.position.y - near.pos.y)).toBeLessThanOrEqual(3);
    }
  });
});
