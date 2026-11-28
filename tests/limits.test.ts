import { Vector3 } from 'three';
import { WATER_LEVEL, WORLD_SEED } from '../src/config';
import { NO_DRIFT } from '../src/drive/drift';
import { STEP, type KartState } from '../src/drive/handling';
import { createLimits, resolveWall } from '../src/drive/limits';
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
  expect(limits.line(n - 3)).toBeCloseTo(limits.line(3), 1); expect(limits.line(n - 22)).toBe(23);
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
test('between samples the wall changes continuously', () => {
  for (let d = -20; d < 20; d += 0.25) {
    const at = (dist: number) => { const p = track.pointAt(dist); return limits.limitAt(p.x, p.z, track.nearestIndex(p.x, p.z)); };
    expect(Math.abs(at(d + 0.25) - at(d))).toBeLessThan(0.4);
  }
});
test('every return pose is inside the walls', () => { for (let i = 0; i < n; i++) expect(limits.limit(i)).toBeGreaterThan(0); });

// a wall beside a straight track running along +Z, left normal +X
const sample = { pos: new Vector3(), tangent: new Vector3(0, 0, 1), normal: new Vector3(1, 0, 0), dist: 0 };
const kart = (x: number, heading: number, speed: number): KartState => ({ x, z: 0, vx: Math.sin(heading) * speed, vz: Math.cos(heading) * speed, heading, speed, steer: 0, ...NO_DRIFT });

test('inside the limit nothing changes', () => { const k = kart(5, 0.5, 30); expect(resolveWall(k, sample, 10, false)).toEqual({ state: k, touching: false, hit: false }); });
test('head-on: held at the limit, bounced at 30 %, half the speed gone', () => {
  const r = resolveWall(kart(10.2, Math.PI / 2, 40), sample, 10, false);
  expect(r.state.x).toBeCloseTo(10, 5); expect(r.state.vx).toBeCloseTo(-12, 5); expect(r.state.speed).toBeCloseTo(20, 5); expect(r.hit).toBe(true);
});
test('a graze costs almost nothing and keeps the speed along the wall', () => {
  const r = resolveWall(kart(10.05, 0.087, 40), sample, 10, false);
  expect(r.state.speed).toBeGreaterThan(38); expect(r.state.vz).toBeCloseTo(40 * Math.cos(0.087), 5);
});
test('speed is taken once per hit', () => {
  const first = resolveWall(kart(10.2, 0.8, 40), sample, 10, false);
  const again = resolveWall({ ...first.state, x: 9.9 }, sample, 10, first.touching);
  expect(again.touching).toBe(true);
  const third = resolveWall({ ...again.state, x: 10.1, vx: 5 }, sample, 10, again.touching);
  expect(third.hit).toBe(false); expect(third.state.speed).toBe(first.state.speed);
  expect(resolveWall({ ...third.state, x: 9 }, sample, 10, third.touching).touching).toBe(false);
});
test('the heading turns along the wall, forwards and in reverse, on both sides', () => {
  expect(resolveWall(kart(10.1, 1, 20), sample, 10, true).state.heading).toBeCloseTo(1 - 2 * STEP, 8);
  expect(resolveWall(kart(-10.1, -1, 20), sample, 10, true).state.heading).toBeCloseTo(-1 + 2 * STEP, 8);
  const back = resolveWall(kart(10.1, -1.9, -9), sample, 10, true).state; // reversing into the left wall
  expect(Math.sin(back.heading) * -1).toBeLessThan(Math.sin(-1.9) * -1);
  expect(resolveWall(kart(10.1, Math.PI / 2, 20), sample, 10, true).state.heading).toBeLessThan(Math.PI / 2);
});
