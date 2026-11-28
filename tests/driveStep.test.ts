import { WATER_LEVEL, WORLD_SEED } from '../src/config';
import { createGround } from '../src/drive/ground';
import type { DriveInput } from '../src/drive/input';
import { createLimits } from '../src/drive/limits';
import type { KartState } from '../src/drive/handling';
import { padSamples } from '../src/drive/pads';
import { createDriveStep, type Footing } from '../src/drive/step';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { buildWater } from '../src/terrain/water';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';

const track = buildTrack(OLYMPUS_POINTS), water = buildWater(WORLD_SEED), heights = buildHeightField(buildRoadField(track), WORLD_SEED, water);
const ground = createGround(track, heights, water), limits = createLimits(track, water), step = createDriveStep(track, ground, limits), n = track.samples.length;
const gas: DriveInput = { throttle: true, brake: false, steer: 0 };

test('driving hard into walls all round the lap: never past a limit, never wet, never stuck', () => {
  // every 47th sample, plus the ones either side of the start arch and the bridge
  const starts = [...Array.from({ length: Math.ceil(n / 47) }, (_, k) => k * 47), n - 20, n - 6, 4, 22, 66];
  for (const i of starts) for (const angle of [1.57, -1.57, 0.5, -0.5]) {
    const s = track.samples[i];
    let f: Footing = { state: { ...ground.returnPose(i), heading: Math.atan2(s.tangent.x, s.tangent.z) + angle, speed: 45 }, index: i, touching: false };
    for (let k = 0; k < 360; k++) {
      const next = step(f, gas, 1);
      expect(next.returned).toBe(false);
      expect(Math.abs(track.lateral(next.state.x, next.state.z, next.index))).toBeLessThan(limits.limitAt(next.state.x, next.state.z, next.index) + 0.15);
      expect(ground.surface(next.state.x, next.state.z, next.index).y).toBeGreaterThan(WATER_LEVEL);
      expect(Math.hypot(next.state.x - f.state.x, next.state.z - f.state.z)).toBeLessThan(1);
      f = next;
    }
    expect(f.state.speed).toBeGreaterThan(5);
  }
}, 60_000);
test('reversing into walls never traps the kart either', () => {
  const back: DriveInput = { throttle: false, brake: true, steer: 0 };
  for (let i = 0; i < n; i += 101) {
    const s = track.samples[i];
    let f: Footing = { state: { ...ground.returnPose(i), heading: Math.atan2(s.tangent.x, s.tangent.z) + 1.57 }, index: i, touching: false };
    for (let k = 0; k < 960; k++) f = step(f, back, 1);
    expect(f.state.speed).toBeLessThan(-5);
  }
});
test('off the road the kart is held to half speed', () => {
  const i = 600, s = track.samples[i];
  let f: Footing = { state: { ...ground.returnPose(i), x: s.pos.x + s.normal.x * 16, z: s.pos.z + s.normal.z * 16, speed: 45 }, index: i, touching: false };
  for (let k = 0; k < 120; k++) f = step(f, gas, 0);
  expect(f.state.speed).toBeLessThan(23);
});
test('a narrowing wall is a real wall: it costs some speed and never shoves the kart sideways', () => {
  // two runs into the start arch and one back into the bridge funnel, each starting inside the walls
  for (const [from, side] of [[n - 24, 1], [n - 24, -1], [88, 1]] as const) {
    const s = track.samples[from], heading = Math.atan2(s.tangent.x, s.tangent.z) + (from > n / 2 ? 0 : Math.PI);
    let f: Footing = { state: { ...ground.returnPose(from), x: s.pos.x + s.normal.x * 19 * side, z: s.pos.z + s.normal.z * 19 * side, heading,
      speed: 22.5, vx: Math.sin(heading) * 22.5, vz: Math.cos(heading) * 22.5 }, index: from, touching: false };
    let hits = 0;
    for (let k = 0; k < 150; k++) {
      const next = step(f, gas, 0);
      const inward = Math.abs(track.lateral(f.state.x, f.state.z, next.index)) - Math.abs(track.lateral(next.state.x, next.state.z, next.index));
      expect(inward * 120).toBeLessThan(14);
      if (next.hit) { hits++; expect(next.state.speed).toBeLessThan(f.state.speed - 1); }
      f = next;
    }
    expect(hits).toBeGreaterThan(0);
  }
});
const footing = (i: number, extra: Partial<KartState>): Footing => ({ state: { ...ground.returnPose(i), ...extra }, index: i, touching: false });
test('a pad boosts a kart driving forwards, not one reversing', () => {
  const p = padSamples(track)[0], i = track.nearestIndex(p.pos.x, p.pos.z);
  expect(step(footing(i, { speed: 30 }), gas, 1).state.boost).toBeCloseTo(0.9, 5);
  expect(step(footing(i, { speed: -5 }), { throttle: false, brake: true, steer: 0 }, 1).state.boost).toBe(0);
});
test('a wall hit ends the drift, keeps the boost, and the key must be pressed again', () => {
  const i = 600, s = track.samples[i], held: DriveInput = { throttle: true, brake: false, steer: 1, drift: true };
  let f = footing(i, { x: s.pos.x + s.normal.x * 21.4, z: s.pos.z + s.normal.z * 21.4, speed: 30, drift: 1, charge: 2, lean: 1, boost: 1 });
  f = step(f, held, 0);
  expect([f.state.drift, f.state.charge, f.state.latch]).toEqual([0, 0, true]); expect(f.state.boost).toBeGreaterThan(0.9);
  for (let k = 0; k < 120; k++) f = step(f, held, 0);
  expect(f.state.drift).toBe(0);
});
test('boosting hard into walls never passes a limit or jumps', () => {
  for (const i of [100, 600, 1000]) for (const angle of [1.57, -1.57]) {
    const s = track.samples[i];
    let f = footing(i, { heading: Math.atan2(s.tangent.x, s.tangent.z) + angle, speed: 56, boost: 5 });
    for (let k = 0; k < 240; k++) {
      const next = step(f, gas, 1);
      expect(Math.abs(track.lateral(next.state.x, next.state.z, next.index))).toBeLessThan(limits.limitAt(next.state.x, next.state.z, next.index) + 0.15);
      expect(Math.hypot(next.state.x - f.state.x, next.state.z - f.state.z)).toBeLessThan(1);
      f = next;
    }
  }
}, 30_000);
test('a wall hit during a boost still costs speed, which then returns by ordinary acceleration', () => {
  const i = 600, s = track.samples[i], heading = Math.atan2(s.tangent.x, s.tangent.z) + 1.57;
  let f = footing(i, { x: s.pos.x + s.normal.x * 19, z: s.pos.z + s.normal.z * 19, heading, speed: 45, vx: Math.sin(heading) * 45, vz: Math.cos(heading) * 45, boost: 1.7 });
  for (let k = 0; k < 120 && !(f as { hit?: boolean }).hit; k++) f = step(f, gas, 0);
  const after = f.state.speed;
  expect(after).toBeLessThan(35); expect(f.state.boost).toBeGreaterThan(1);
  for (let k = 0; k < 30; k++) { f = step(f, gas, 0); expect(f.state.speed).toBeLessThanOrEqual(after + 20 * (k + 1) / 120 + 1e-9); }
});
test('a pad still jumps a crawling kart to boost speed', () => {
  const p = padSamples(track)[0], i = track.nearestIndex(p.pos.x, p.pos.z);
  const heading = Math.atan2(p.tangent.x, p.tangent.z);
  const first = step(footing(i, { heading, speed: 2 }), gas, 0);
  expect(step(first, gas, 0).state.speed).toBeGreaterThanOrEqual(47.6 - 1e-9);
});
test('a straight head-on wall hit is counted once', () => {
  for (const [i, speed] of [[600, 45], [600, 30], [1000, 56], [300, 15]] as const) for (const side of [1, -1]) {
    const s = track.samples[i], heading = Math.atan2(s.tangent.x, s.tangent.z) + 1.5708 * side;
    let f = footing(i, { x: s.pos.x + s.normal.x * 19 * side, z: s.pos.z + s.normal.z * 19 * side, heading, speed, vx: Math.sin(heading) * speed, vz: Math.cos(heading) * speed });
    let hits = 0;
    for (let k = 0; k < 180; k++) { const next = step(f, gas, 0); if (next.hit) hits++; f = next; }
    expect(hits).toBe(1);
  }
});
test('a wall hit keeps stored boost, and holding Shift carries on after the speed loss', () => {
  const i = 600, s = track.samples[i], heading = Math.atan2(s.tangent.x, s.tangent.z) + 1.57;
  let f = footing(i, { x: s.pos.x + s.normal.x * 19, z: s.pos.z + s.normal.z * 19, heading, speed: 45, vx: Math.sin(heading) * 45, vz: Math.cos(heading) * 45, stored: 3.4 });
  const burn: DriveInput = { ...gas, boost: true };
  let hit = false;
  for (let k = 0; k < 120 && !hit; k++) { const next = step(f, burn, 0); hit = next.hit; f = next; }
  const after = f.state.speed;
  expect(after).toBeLessThan(40); expect(f.state.stored).toBeGreaterThan(2);
  for (let k = 0; k < 30; k++) { f = step(f, burn, 0); expect(f.state.speed).toBeLessThanOrEqual(after + 40 * (k + 1) / 120 + 1e-9); }
});
test('being put back on the road keeps stored boost', () => {
  const wet = createDriveStep(track, { ...ground, mustReturn: () => true }, limits);
  const back = wet(footing(600, { speed: 20, stored: 2 }), gas, 1);
  expect([back.returned, back.state.stored, back.state.speed]).toEqual([true, 2, 0]);
});
test('touching a pad uses none of the stored boost, whether Shift is held or just let go', () => {
  const p = padSamples(track)[0], i = track.nearestIndex(p.pos.x, p.pos.z), heading = Math.atan2(p.tangent.x, p.tangent.z);
  for (const [extra, input] of [[{}, { ...gas, boost: true }], [{ trailing: true, speed: 50 }, gas]] as const) {
    let f = footing(i, { heading, speed: 30, stored: 2, ...extra });
    for (let k = 0; k < 30; k++) f = step(f, input, 0);
    expect([f.state.stored, f.state.burning]).toEqual([2, false]); expect(f.state.boost).toBeGreaterThan(0);
  }
});
