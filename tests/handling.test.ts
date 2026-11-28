import { NO_DRIFT } from '../src/drive/drift';
import { speedCap, STEP, stepKart, type KartState } from '../src/drive/handling';
import type { DriveInput } from '../src/drive/input';

const still: KartState = { x: 0, z: 0, vx: 0, vz: 0, heading: 0, speed: 0, steer: 0, ...NO_DRIFT };
const gas: DriveInput = { throttle: true, brake: false, steer: 0 }, none: DriveInput = { throttle: false, brake: false, steer: 0 }, brake: DriveInput = { throttle: false, brake: true, steer: 0 };
const run = (s: KartState, input: DriveInput, seconds: number, grade = 0, strength = 1) => { for (let i = 0; i < Math.round(seconds / STEP); i++) s = stepKart(s, input, grade, strength); return s; };

test('flat road: 20 m/s² up to 45 m/s, straight ahead', () => {
  expect(run(still, gas, 1).speed).toBeCloseTo(20, 1);
  const s = run(still, gas, 10); expect(s.speed).toBeCloseTo(45, 5); expect(s.x).toBeCloseTo(0, 6); expect(s.z).toBeGreaterThan(300);
});
test('brake 34, coast 7, reverse 12 down to −9', () => {
  const fast = run(still, gas, 10);
  expect(run(fast, brake, 0.5).speed).toBeCloseTo(28, 1); expect(run(fast, none, 1).speed).toBeCloseTo(38, 1);
  expect(run(still, brake, 0.5).speed).toBeCloseTo(-6, 1); expect(run(still, brake, 5).speed).toBe(-9);
  expect(run(fast, none, 20).speed).toBe(0);
});
test('hills move the cap about 8 % on the steepest climb, and strength 0 turns it off', () => {
  expect(speedCap(0.116, 1)).toBeCloseTo(41.4, 1); expect(speedCap(-0.116, 1)).toBeCloseTo(48.6, 1); expect(speedCap(0.116, 0)).toBe(45);
  expect(run(still, gas, 10, 0.116).speed).toBeCloseTo(speedCap(0.116, 1), 5);
  const slowing = run(run(still, gas, 10), gas, 0.1, 0.116); expect(slowing.speed).toBeCloseTo(45 - 1.8, 1);
});
test('without gas a descent does not push the kart', () => expect(run(still, none, 2, -0.1).speed).toBe(0));
test('steering: none when stopped, left when positive, reversed backing up', () => {
  const left: DriveInput = { ...gas, steer: 1 };
  expect(stepKart(still, { ...none, steer: 1 }, 0, 1).heading).toBe(0);
  const s = run(run(still, gas, 3), left, 0.5); expect(s.heading).toBeGreaterThan(0.3); expect(s.x).toBeGreaterThan(0);
  const back = run(run(still, brake, 2), { ...brake, steer: 1 }, 0.5); expect(back.heading).toBeLessThan(0); expect(back.speed).toBe(-9);
});
test('at 45 m/s a held turn settles at about 1.15 rad/s, 20 % gentler than the test', () => {
  const turning = run(run(still, gas, 10), { ...gas, steer: 1 }, 0.5), next = stepKart(turning, { ...gas, steer: 1 }, 0, 1);
  expect((next.heading - turning.heading) / STEP).toBeCloseTo(2 * (1 - 0.35 * 45 / 56) * 0.8, 2);
});
test('steering eases in over 0.2 s and centres in 0.1 s', () => {
  const left: DriveInput = { ...gas, steer: 1 }, fast = run(still, gas, 10);
  expect(run(fast, left, 0.1).steer).toBeCloseTo(0.5, 5);
  const full = run(fast, left, 0.2); expect(full.steer).toBeCloseTo(1, 5);
  expect(run(full, gas, 0.05).steer).toBeCloseTo(0.5, 5); expect(run(full, gas, 0.1).steer).toBeCloseTo(0, 5);
  expect(run(full, left, 5).steer).toBe(1);
});
test('swapping sides never jumps the steering', () => {
  let s = run(run(still, gas, 10), { ...gas, steer: 1 }, 0.5);
  for (let i = 0; i < 60; i++) { const next = stepKart(s, { ...gas, steer: -1 }, 0, 1); expect(Math.abs(next.steer - s.steer)).toBeLessThanOrEqual(STEP / 0.1 + 1e-9); s = next; }
  expect(s.steer).toBe(-1);
});
test('the hill effect stays within half and one and a half of top speed', () => {
  expect(speedCap(0.49, 3)).toBe(22.5); expect(speedCap(-0.49, 3)).toBe(67.5);
  expect(run(still, none, 1, 0.49, 3).speed).toBe(0);
});
test('off the road the top speed halves and extra speed falls at 40 m/s²', () => {
  let s = still; for (let i = 0; i < 1200; i++) s = stepKart(s, gas, 0, 1, true); expect(s.speed).toBeCloseTo(22.5, 5);
  let f = run(still, gas, 10); for (let i = 0; i < 12; i++) f = stepKart(f, gas, 0, 1, true); expect(f.speed).toBeCloseTo(45 - 4, 5);
});
