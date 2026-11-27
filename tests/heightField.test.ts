import { buildTrack } from '../src/track/trackModel';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildRoadField } from '../src/terrain/roadField';
import { buildHeightField } from '../src/terrain/heightField';
import { WORLD_SEED, ROAD_HALF_WIDTH, CURB_WIDTH, TERRAIN_CENTER } from '../src/config';

const track = buildTrack(OLYMPUS_POINTS), road = buildRoadField(track), h = buildHeightField(road, WORLD_SEED);
test('terrain sits just under the road across its full width', () => {
  for (let i = 0; i < track.samples.length; i += 5) {
    const s = track.samples[i];
    for (const off of [-ROAD_HALF_WIDTH - CURB_WIDTH, 0, ROAD_HALF_WIDTH + CURB_WIDTH]) {
      const y = h.heightAt(s.pos.x + s.normal.x * off, s.pos.z + s.normal.z * off);
      expect(y).toBeLessThanOrEqual(s.pos.y - 0.1); expect(y).toBeGreaterThan(s.pos.y - 1.0);
    }
  }
});
test('mountains rise at the map edge', () => { expect(h.heightAt(TERRAIN_CENTER.x + 1000, TERRAIN_CENTER.z)).toBeGreaterThan(150); });
test('deterministic for a seed', () => { expect(buildHeightField(road, WORLD_SEED).heightAt(12, 34)).toBe(h.heightAt(12, 34)); });
test('shoulders are drivable, not cliffs', () => {
  const s = track.samples[800], p = (o: number) => [s.pos.x + s.normal.x * o, s.pos.z + s.normal.z * o] as const;
  expect(h.slopeAt(...p(ROAD_HALF_WIDTH + 6))).toBeLessThan(0.6);
});
test('Olympus massif rises near the summit, away from the road', () => {
  expect(h.heightAt(130, 760)).toBeGreaterThan(h.heightAt(-300, -150));
});
