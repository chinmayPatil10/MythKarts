import { buildTrack } from '../src/track/trackModel';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { TOUR_SPEED, MAX_GRADE, ROAD_HALF_WIDTH, CURB_WIDTH } from '../src/config';

const t = buildTrack(OLYMPUS_POINTS);
test('lap length is 2.5–3 km', () => { expect(t.length).toBeGreaterThanOrEqual(2500); expect(t.length).toBeLessThanOrEqual(3000); });
test('lap at tour speed takes 65–80 s', () => { const s = t.length / TOUR_SPEED; expect(s).toBeGreaterThanOrEqual(65); expect(s).toBeLessThanOrEqual(80); });
test('no grade steeper than 12%', () => {
  t.samples.forEach((s, i) => { const n = t.samples[(i + 1) % t.samples.length];
    const run = Math.hypot(n.pos.x - s.pos.x, n.pos.z - s.pos.z);
    expect(Math.abs(n.pos.y - s.pos.y) / run).toBeLessThanOrEqual(MAX_GRADE); });
});
test('road never overlaps itself', () => {
  const minGap = 2 * (ROAD_HALF_WIDTH + CURB_WIDTH) + 20; // room for a shoulder between passes
  for (let i = 0; i < t.samples.length; i += 4) for (let j = 0; j < t.samples.length; j += 4) {
    const along = Math.abs(t.samples[i].dist - t.samples[j].dist), loopGap = Math.min(along, t.length - along);
    if (loopGap > 150) expect(t.samples[i].pos.distanceTo(t.samples[j].pos)).toBeGreaterThan(minGap);
  }
});
test('summit is the highest point and the start is flat', () => {
  expect(Math.max(...t.samples.map(s => s.pos.y))).toBeCloseTo(98, -1);
  expect(Math.abs(t.samples[0].tangent.y)).toBeLessThan(0.05);
});
test('nearestIndex and lateral agree with geometry', () => {
  const s = t.samples[300], p = s.pos.clone().addScaledVector(s.normal, 5);
  const i = t.nearestIndex(p.x, p.z);
  expect(Math.abs(i - 300)).toBeLessThanOrEqual(2);
  expect(t.lateral(p.x, p.z, i)).toBeCloseTo(5, 0);
});
test('nearestIndex with a guess wraps around the loop start', () => {
  const s = t.samples[1];
  expect(t.nearestIndex(s.pos.x, s.pos.z, t.samples.length - 3)).toBe(1);
});
test('normal is horizontal, unit, and to the left of travel', () => {
  const s = t.samples[100];
  expect(s.normal.y).toBe(0);
  expect(s.normal.length()).toBeCloseTo(1, 6);
  // left of travel: right = forward x up, so forward x left points up
  expect(s.tangent.clone().setY(0).cross(s.normal).y).toBeGreaterThan(0);
});
test('pointAt wraps distance', () => {
  expect(t.pointAt(t.length + 10).distanceTo(t.pointAt(10))).toBeLessThan(1e-6);
});
