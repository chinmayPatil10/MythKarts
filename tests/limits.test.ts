import { WATER_LEVEL, WORLD_SEED } from '../src/config';
import { createLimits } from '../src/drive/limits';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { bridgeSpan, buildWater } from '../src/terrain/water';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';

const track = buildTrack(OLYMPUS_POINTS), water = buildWater(WORLD_SEED), heights = buildHeightField(buildRoadField(track), WORLD_SEED, water);
const limits = createLimits(track, water), span = bridgeSpan(track, water), n = track.samples.length;

test('open road, bridge and start arch', () => {
  expect(limits.line(600)).toBe(23); expect(limits.limit(600)).toBeCloseTo(21.3, 5);
  for (let i = span.start - 3; i <= span.end + 3; i++) expect(limits.line(i)).toBeCloseTo(10.8, 5);
  expect(limits.line(0)).toBeCloseTo(10.4, 5);
});
test('the arch narrowing wraps round the start line', () => {
  expect(limits.line(n - 1)).toBeLessThan(11); expect(limits.line(1)).toBeLessThan(11);
  expect(limits.line(n - 3)).toBeCloseTo(limits.line(3), 1); expect(limits.line(n - 12)).toBe(23);
});
test('the wall never jumps', () => { for (let i = 0; i < n; i++) expect(Math.abs(limits.line((i + 1) % n) - limits.line(i))).toBeLessThan(2.6); });
test('no water is reachable off the bridge', () => {
  for (let i = 0; i < n; i++) {
    if (i >= span.start - 3 && i <= span.end + 3) continue;
    const s = track.samples[i];
    for (const side of [1, -1]) for (let l = 0; l <= limits.limit(i); l += 0.5)
      expect(heights.heightAt(s.pos.x + s.normal.x * l * side, s.pos.z + s.normal.z * l * side)).toBeGreaterThan(WATER_LEVEL);
  }
});
test('every return pose is inside the walls', () => { for (let i = 0; i < n; i++) expect(limits.limit(i)).toBeGreaterThan(0); });
