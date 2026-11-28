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
const shift: DriveInput = { throttle: false, brake: false, steer: 0, boost: true };
const full = { ...fast, stored: 3.4 };

test('letting go stores the boost, without firing it', () => {
  const out = run(run(fast, hold, 2), gas, STEP);
  expect([out.drift, out.boost, out.burning]).toEqual([0, 0, false]);
  expect(out.stored).toBeCloseTo(1.7, 9); expect(out.speed).toBeLessThanOrEqual(45);
});
test('the bar holds 3.4 s', () => expect(run(run({ ...fast, stored: 3 }, hold, 2), gas, STEP).stored).toBe(3.4));
test('Shift spends stored boost in driving time', () => {
  const half = run(full, shift, 1);
  expect(half.stored).toBeCloseTo(2.4, 6); expect(half.burning).toBe(true);
});
test('after letting go the bar drains until the kart is back to normal speed, then keeps the rest', () => {
  const half = run(full, shift, 1), slowed = run(half, gas, 2);
  expect(half.stored - slowed.stored).toBeCloseTo((56 - 45) / 18, 1); expect(slowed.burning).toBe(false);
  expect(run(slowed, gas, 2).stored).toBe(slowed.stored);
});
test('letting go below normal speed costs nothing', () => {
  const short = run({ ...still, speed: 10, vz: 10, stored: 3.4 }, shift, 0.2);
  expect(short.speed).toBeLessThan(45); expect(run(short, gas, 2).stored).toBe(short.stored);
});
test('tapping Shift never goes further than holding it, on the road or the grass', () => {
  for (const [offRoad, normal] of [[false, 45], [true, 22.5]] as const) {
    const gained = (on: number, off: number) => {
      let s: KartState = { ...still, speed: normal, vz: normal, stored: 3.4 };
      for (let k = 0; k < 2400; k++) s = stepKart(s, { ...gas, boost: k % (on + off) < on }, 0, 1, offRoad);
      return s.z - normal * 2400 * STEP;
    };
    const held = gained(2400, 0);
    for (const [on, off] of [[1, 1], [1, 2], [3, 5], [12, 26], [33, 73], [60, 120]]) expect(gained(on, off)).toBeLessThan(held * 1.03);
  }
});
test('braking pauses the cost without cancelling it, and a pad takes it over', () => {
  const half = run(full, shift, 1), tapped = stepKart(half, { throttle: false, brake: true, steer: 0 }, 0, 1);
  expect(tapped.stored).toBe(half.stored);
  expect(run(tapped, gas, 0.2).stored).toBeCloseTo(half.stored - 0.2, 6);
  const pad = run({ ...half, boost: 0.5 }, gas, 0.4);
  expect(pad.stored).toBe(half.stored);
});
test('burning pushes at 40 m/s² up to 56 without gas or a jump', () => {
  const crawl = { ...still, speed: 10, vz: 10, stored: 3.4 };
  const first = stepKart(crawl, shift, 0, 1);
  expect(first.speed).toBeCloseTo(10 + 40 * STEP, 9);
  expect(run(full, shift, 1).speed).toBeCloseTo(56, 6);
  expect(run(run(full, shift, 1), gas, 3).speed).toBeCloseTo(45, 1);
});
test('an empty bar does nothing and drains to exactly zero', () => {
  expect(run(fast, { ...gas, boost: true }, 0.5)).toEqual(run(fast, gas, 0.5));
  const out = run({ ...fast, stored: 0.6 }, shift, 1);
  expect([out.stored, out.burning]).toEqual([0, false]);
});
test('braking, reversing and pad boosts use none of it', () => {
  const braking = run(full, { throttle: false, brake: true, steer: 0, boost: true }, 0.3);
  expect([braking.stored, braking.burning]).toEqual([3.4, false]);
  expect(run({ ...still, speed: -5, stored: 2 }, shift, STEP).stored).toBe(2);
  const pad = run({ ...full, boost: 0.5 }, { ...gas, boost: true }, 0.4);
  expect([pad.stored, pad.burning]).toEqual([3.4, false]);
});
test('boost ignores grass, and braking ends a pad boost', () => {
  expect(run(run(full, shift, 1), shift, 0.5, true).speed).toBeCloseTo(56, 6);
  expect(run({ ...fast, boost: 1 }, { throttle: false, brake: true, steer: 0 }, STEP).boost).toBe(0);
});
test('boosting and drifting happen together', () => {
  const both = run(full, { ...hold, boost: true }, 0.8);
  expect([both.drift, both.burning]).toEqual([1, true]); expect(both.charge).toBeGreaterThan(0.7);
});
test('a drift that ends because the kart slowed down stores nothing', () => {
  let s = run(fast, hold, 2);
  for (let i = 0; i < 1200 && s.drift; i++) s = stepKart(s, { throttle: false, brake: false, steer: 1, drift: true }, 0, 1);
  expect(s.drift).toBe(0); expect(s.speed).toBeLessThan(9); expect(s.stored).toBe(0);
});
test('without gas, speed above the cap falls at 18 m/s², not faster', () => {
  const half = run(full, shift, 1), coasting = run(half, { throttle: false, brake: false, steer: 0 }, 0.5);
  expect(coasting.speed).toBeCloseTo(56 - 9, 6);
});
