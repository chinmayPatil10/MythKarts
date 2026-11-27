import { buildTrack } from '../src/track/trackModel';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildWater, bridgeSpan } from '../src/terrain/water';
import { WORLD_SEED } from '../src/config';

const water = buildWater(WORLD_SEED), track = buildTrack(OLYMPUS_POINTS);

/** Number of maximal runs of `true` around a closed loop. */
function countRuns(flags: boolean[]): number {
  let runs = 0;
  flags.forEach((f, i) => { if (f && !flags[(i - 1 + flags.length) % flags.length]) runs++; });
  return runs === 0 && flags.every(Boolean) ? 1 : runs;
}

test('lake, river and pond are water; the map corners are not', () => {
  expect(water.sdf(40, 300)).toBeLessThan(-100);
  expect(water.sdf(90, -14)).toBeLessThan(-8);
  expect(water.sdf(130, -230)).toBeLessThan(-50);
  expect(water.sdf(-800, -600)).toBeGreaterThan(300);
});
test('the river crosses the road exactly once, about 90 m after the start', () => {
  const runs = countRuns(track.samples.map(s => water.sdf(s.pos.x, s.pos.z) < 0));
  expect(runs).toBe(1);
  const span = bridgeSpan(track, water), mid = track.samples[(span.start + span.end) >> 1].dist;
  expect(mid).toBeGreaterThan(70); expect(mid).toBeLessThan(110);
});
test('bridge span is clear of the start arch and billboard 0', () => {
  const span = bridgeSpan(track, water);
  expect(track.samples[span.start].dist).toBeGreaterThan(30);
  expect(track.samples[span.end].dist).toBeLessThan(170 - 20);
});
test('water stays away from the road except at the crossing', () => {
  const span = bridgeSpan(track, water, 60);
  track.samples.forEach((s, i) => { if (i < span.start || i > span.end) expect(water.sdf(s.pos.x, s.pos.z)).toBeGreaterThan(40); });
});
test('sdf is continuous and deterministic', () => {
  expect(buildWater(WORLD_SEED).sdf(12, 34)).toBe(water.sdf(12, 34));
  expect(Math.abs(water.sdf(80.5, 40) - water.sdf(80, 40))).toBeLessThan(0.6);
});
test('bridgeSpan refuses a track the river never reaches', () => {
  expect(() => bridgeSpan(track, { level: -4, sdf: () => 1000 })).toThrow();
});
test('bridgeSpan refuses a crossing that straddles the start line', () => {
  const start = track.samples[0].pos;
  const atStart = { level: -4, sdf: (x: number, z: number) => Math.hypot(x - start.x, z - start.z) - 5 };
  expect(() => bridgeSpan(track, atStart, 18)).toThrow(/start line/);
});
