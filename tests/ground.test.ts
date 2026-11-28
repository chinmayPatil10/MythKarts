import { WATER_LEVEL, WORLD_SEED } from '../src/config';
import { createGround } from '../src/drive/ground';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { bridgeSpan, buildWater } from '../src/terrain/water';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';

const track = buildTrack(OLYMPUS_POINTS), water = buildWater(WORLD_SEED), heights = buildHeightField(buildRoadField(track), WORLD_SEED, water);
const ground = createGround(track, heights, water), span = bridgeSpan(track, water);
const at = (i: number, lat: number) => { const s = track.samples[i]; return ground.surface(s.pos.x + s.normal.x * lat, s.pos.z + s.normal.z * lat, i); };

test('on the road the kart sits on the road surface, uphill too', () => {
  for (let i = 0; i < track.samples.length; i += 7) expect(at(i, 3).y).toBeCloseTo(track.samples[i].pos.y + 0.02, 1);
});
test('off the road it follows the terrain, with no step at the edge', () => {
  const i = 300, s = track.samples[i];
  expect(at(i, 25).y).toBeCloseTo(heights.heightAt(s.pos.x + s.normal.x * 25, s.pos.z + s.normal.z * 25), 5);
  for (let lat = 9; lat < 13; lat += 0.1) expect(Math.abs(at(i, lat + 0.1).y - at(i, lat).y)).toBeLessThan(0.12);
});
test('the bridge deck holds the kart over the river', () => {
  const mid = (span.start + span.end) >> 1;
  expect(at(mid, 0).y).toBeCloseTo(track.samples[mid].pos.y + 0.02, 1); expect(ground.mustReturn(at(mid, 0))).toBe(false);
  expect(ground.mustReturn(at(mid, 10.8), at(mid, 10.4))).toBe(false); expect(ground.mustReturn(at(mid, 11.5), at(mid, 10.8))).toBe(true);
});
test('water and straying far send the kart back', () => {
  expect(ground.mustReturn(ground.surface(40, 300))).toBe(true);
  expect(ground.mustReturn(at(300, 70))).toBe(true); expect(ground.mustReturn(at(300, 30))).toBe(false);
});
test('being put back never triggers another return', () => {
  for (let i = 0; i < track.samples.length; i++) {
    const p = ground.returnPose(i), s = ground.surface(p.x, p.z, i);
    expect(ground.mustReturn(s)).toBe(false); expect(p.speed).toBe(0);
    expect(Math.sin(p.heading) * track.samples[i].tangent.x + Math.cos(p.heading) * track.samples[i].tangent.z).toBeGreaterThan(0.9);
  }
});
test('dry ground beside the bridge span does not send the kart back', () => {
  let farDry = 0, level = 0;
  for (let i = span.start; i <= span.end; i++) for (const lat of [30, -30, 11.5, -11.5]) {
    const s = at(i, lat), drop = track.samples[s.index].pos.y - s.y;
    if (s.y < WATER_LEVEL) continue;
    if (Math.abs(lat) === 30) { expect(ground.mustReturn(s)).toBe(false); farDry++; }
    else if (drop < 1) { expect(ground.mustReturn(s)).toBe(false); level++; }
  }
  expect(farDry).toBeGreaterThan(0); expect(level).toBeGreaterThan(0);
});
test('crossing the deck edge never moves the kart more than half a metre without putting it back', () => {
  let returned = 0;
  for (let i = span.start - 3; i <= span.end + 3; i++) for (const side of [1, -1]) {
    const on = at(i, 10.99 * side), off = at(i, 11.01 * side);
    for (const [from, to] of [[on, off], [off, on]]) {
      if (ground.mustReturn(to, from)) returned++;
      else expect(Math.abs(to.y - from.y)).toBeLessThanOrEqual(0.5);
    }
  }
  expect(returned).toBeGreaterThan(0);
});
test('a kart that was never on the deck is not treated as falling off it', () => {
  let checked = 0;
  for (let i = span.start; i <= span.end; i++) for (const side of [1, -1]) {
    const now = at(i, 12 * side);
    if (now.y < WATER_LEVEL) continue;
    expect(ground.mustReturn(now, at(i, 12.4 * side))).toBe(false); checked++;
  }
  expect(checked).toBeGreaterThan(0);
});
test('very steep ground counts as steep, not flat', () => {
  const ramp = createGround(track, { heightAt: (x: number) => 0.8 * x, slopeAt: () => 0.8 }, water), s = track.samples[300];
  const x = s.pos.x + s.normal.x * 30, z = s.pos.z + s.normal.z * 30;
  expect(ramp.grade(x, z, Math.PI / 2, 300)).toBe(0.5); expect(ramp.grade(x, z, -Math.PI / 2, 300)).toBe(-0.5);
});
test('the drop beside the deck is not read as a slope', () => {
  const mid = (span.start + span.end) >> 1, s = track.samples[mid];
  const outward = Math.atan2(s.normal.x, s.normal.z);
  expect(ground.grade(s.pos.x + s.normal.x * 10, s.pos.z + s.normal.z * 10, outward, mid)).toBe(0);
});
