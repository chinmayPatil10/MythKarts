import { buildTrack } from '../src/track/trackModel';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildRoadField } from '../src/terrain/roadField';
import { buildHeightField } from '../src/terrain/heightField';
import { buildWater, bridgeSpan } from '../src/terrain/water';
import { WORLD_SEED, ROAD_HALF_WIDTH, CURB_WIDTH, TERRAIN_CENTER, WATER_LEVEL } from '../src/config';

const track = buildTrack(OLYMPUS_POINTS), road = buildRoadField(track), water = buildWater(WORLD_SEED), h = buildHeightField(road, WORLD_SEED, water);
const span = bridgeSpan(track, water);
test('terrain sits just under the road across its full width (off the bridge)', () => {
  for (let i = 0; i < track.samples.length; i += 5) {
    if (i >= span.start && i <= span.end) continue; // the bridge carries the road here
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

test('the river runs under the bridge', () => {
  const s = track.samples[(span.start + span.end) >> 1];
  expect(h.heightAt(s.pos.x, s.pos.z)).toBeLessThan(WATER_LEVEL - 1);
});
test('the lake is deep and the shore is gentle', () => {
  expect(h.heightAt(40, 300)).toBeLessThan(WATER_LEVEL - 4);
  let checked = false;
  for (let x = 40; x < 260; x += 2) if (h.heightAt(x, 300) > WATER_LEVEL + 1) { expect(h.slopeAt(x, 300)).toBeLessThan(0.5); checked = true; break; }
  expect(checked).toBe(true);
});
test('no water anywhere except the lake, river and pond', () => {
  for (let x = -950; x < 1080; x += 16) for (let z = -700; z < 1340; z += 16)
    if (water.sdf(x, z) > 25) expect(h.heightAt(x, z)).toBeGreaterThan(WATER_LEVEL + 0.5);
});
