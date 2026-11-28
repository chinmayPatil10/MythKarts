import { boostFor, NO_DRIFT } from '../src/drive/drift';
import { STEP, stepKart, type KartState } from '../src/drive/handling';
import type { DriveInput } from '../src/drive/input';

const still: KartState = { x: 0, z: 0, vx: 0, vz: 0, heading: 0, speed: 0, steer: 0, ...NO_DRIFT };
const gas: DriveInput = { throttle: true, brake: false, steer: 0 }, hold: DriveInput = { throttle: true, brake: false, steer: 1, drift: true };
const run = (s: KartState, input: DriveInput, seconds: number, offRoad = false) => { for (let i = 0; i < Math.round(seconds / STEP); i++) s = stepKart(s, input, 0, 1, offRoad); return s; };
const fast = run(still, gas, 10);

test('starts only when steering above 14 m/s', () => {
  expect(run(run(still, gas, 0.5), hold, 0.05).drift).toBe(0); expect(run(fast, { ...gas, drift: true }, 0.1).drift).toBe(0);
  expect(run(fast, hold, 0.05).drift).toBe(1); expect(run(fast, { ...hold, steer: -1 }, 0.05).drift).toBe(-1);
});
test('charge grows faster steering into it, and pauses on grass', () => {
  const d = run(fast, hold, 0.5); expect(d.charge).toBeCloseTo(0.7, 1);
  expect(run(d, { ...hold, steer: 0 }, 0.5).charge - d.charge).toBeCloseTo(0.4, 1);
  expect(run(d, hold, 0.5, true).charge).toBeCloseTo(d.charge, 5);
});
test('boost levels', () => expect([0.7, 0.71, 1.41, 2.41].map(boostFor)).toEqual([0, 0.6, 1.1, 1.7]));
test('release gives the boost: speed jumps, tops out at 56, then falls back', () => {
  const d = run(fast, hold, 2), out = run(d, gas, STEP);
  expect(out.drift).toBe(0); expect(out.boost).toBeCloseTo(1.7, 1); expect(out.speed).toBeGreaterThanOrEqual(47.6);
  expect(run(out, gas, 1).speed).toBeCloseTo(56, 1); expect(run(out, gas, 3).speed).toBeCloseTo(45, 1);
});
test('boost ignores grass, braking ends it', () => {
  const b = run(run(fast, hold, 1.2), gas, STEP);
  expect(run(b, gas, 0.3, true).speed).toBeGreaterThan(47);
  expect(run(b, { throttle: false, brake: true, steer: 0 }, STEP).boost).toBe(0);
});
test('the drift turn eases in and tightens the corner', () => {
  const first = stepKart(fast, hold, 0, 1), full = run(fast, hold, 0.3);
  expect(full.lean).toBeCloseTo(1, 5); expect(first.lean).toBeCloseTo(STEP / 0.2, 5);
  const rate = (s: KartState, i: DriveInput) => (stepKart(s, i, 0, 1).heading - s.heading) / STEP;
  const turning = run(fast, { ...gas, steer: 1 }, 0.3);
  expect(rate(full, hold)).toBeGreaterThan(rate(turning, { ...gas, steer: 1 }) * 1.2);
  expect(Math.abs(rate(first, hold) - rate(fast, { ...gas, steer: 1 }))).toBeLessThan(0.2);
});
test('a drifting kart slides more', () => {
  const slip = (s: KartState) => Math.abs(Math.atan2(Math.sin(s.heading - Math.atan2(s.vx, s.vz)), Math.cos(s.heading - Math.atan2(s.vx, s.vz))));
  expect(slip(run(fast, hold, 0.6))).toBeGreaterThan(slip(run(fast, { ...gas, steer: 1 }, 0.6)) * 2);
});
test('slowing below 9 m/s ends the drift', () => expect(run(run(fast, hold, 0.3), { throttle: false, brake: true, steer: 1, drift: true }, 2).drift).toBe(0));
test('a latched key starts nothing until released', () => {
  const latched = { ...fast, latch: true };
  expect(run(latched, hold, 0.5).drift).toBe(0); expect(run(run(latched, gas, STEP), hold, 0.1).drift).toBe(1);
});
test('a drift that ends because the kart slowed down gives no boost', () => {
  let s = run(fast, hold, 2); // fully charged
  for (let i = 0; i < 1200 && s.drift; i++) s = stepKart(s, { throttle: false, brake: false, steer: 1, drift: true }, 0, 1);
  expect(s.drift).toBe(0); expect(s.speed).toBeLessThan(9); expect(s.boost).toBe(0);
});
