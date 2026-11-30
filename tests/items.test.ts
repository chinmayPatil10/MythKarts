import type { DriveInput } from '../src/drive/input';
import { boxPlaces, createItems, pickPower, POWERS, teamOf, teamScores, type PowerId, type Rider } from '../src/drive/items';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';
import { mulberry32 } from '../src/core/random';
import { NO_DRIFT } from '../src/drive/drift';
import { startRace } from '../src/drive/race';

const track = buildTrack(OLYMPUS_POINTS);
const gas: DriveInput = { throttle: true, brake: false, steer: 1, drift: true, boost: true };
const rider = (progress: number, extra: Partial<Rider> = {}): Rider => ({
  state: { x: 5000, z: 5000, vx: 0, vz: 0, heading: 0, speed: 30, steer: 0, ...NO_DRIFT }, race: { ...startRace(0, track.length), progress, started: true }, ...extra,
});
/** Presses the item key once for kart `i`. */
const use = (items: ReturnType<typeof createItems>, karts: Rider[], i: number) =>
  items.step(karts, karts.map((_, j) => ({ ...gas, item: j === i })), 1 / 120);
const holding = (power: PowerId, progress: number, extra: Partial<Rider> = {}) => rider(progress, { power, ...extra });

test('twelve boxes in three rows across the road', () => {
  const places = boxPlaces(track);
  expect(places.length).toBe(12);
  for (const p of places) expect(Math.abs(track.lateral(p.x, p.z, track.nearestIndex(p.x, p.z)))).toBeLessThan(8);
});
test('a box gives one power to the first kart through, then comes back', () => {
  const items = createItems(track, 1), box = boxPlaces(track)[0];
  const at = () => rider(100, { state: { ...rider(0).state, x: box.x, z: box.z } });
  const karts = [at(), at()];
  items.step(karts, [gas, gas], 1 / 120);
  expect(karts.filter((k) => k.power).length).toBe(1); expect(items.boxes()[0]).toBeGreaterThan(4.9);
  const later = [at()]; for (let i = 0; i < 120 * 5 + 2; i++) items.step(i < 600 ? [] : later, [gas], 1 / 120);
  expect(items.boxes()[0]).toBeGreaterThan(0); expect(later[0].power).toBeDefined();
});
test('leaders get defence, the back gets catching up', () => {
  const rng = mulberry32(4), seen = (place: number) => new Set(Array.from({ length: 400 }, () => pickPower(place, 8, 200, rng)));
  expect([...seen(1)].sort()).toEqual(['sandals', 'shield']);
  expect(seen(8).has('thread')).toBe(true); expect(seen(8).has('shield')).toBe(false);
  const near = new Set(Array.from({ length: 400 }, () => pickPower(8, 8, 10, rng))); expect(near.has('thread')).toBe(false);
  expect(POWERS.length).toBe(5);
});
test('sandals and thread boost; the power is used up', () => {
  for (const power of ['sandals', 'thread'] as const) {
    const items = createItems(track, 1), k = [holding(power, 10), rider(500)];
    use(items, k, 0);
    expect(k[0].state.boost).toBeGreaterThan(1.5); expect(k[0].state.kick).toBe(true); expect(k[0].power).toBeUndefined();
  }
});
test('the bolt slows the rival just ahead, medusa stones the near ones ahead', () => {
  const items = createItems(track, 1), k = [holding('bolt', 10), rider(60), rider(200), rider(5)];
  use(items, k, 0);
  expect(items.pace(k[1])).toBeCloseTo(0.6, 9); expect(items.pace(k[2])).toBe(1); expect(items.pace(k[3])).toBe(1);
  const m = [holding('medusa', 10), rider(30), rider(44), rider(60), rider(5)];
  use(items, m, 0);
  expect(m.map((x) => (x.stone ?? 0) > 1)).toEqual([false, true, true, false, false]);
  expect(items.keys(m[1], gas)).toEqual({ throttle: true, brake: false, steer: 0, drift: false, boost: false });
  for (let i = 0; i < 150; i++) items.step(m, [], 1 / 120);
  expect(items.keys(m[1], gas)).toEqual(gas);
});
test('the shield takes one hit; teammates are never hit', () => {
  const items = createItems(track, 1), k = [holding('bolt', 10), holding('shield', 40)];
  use(items, k, 1); expect(k[1].shield).toBeGreaterThan(7);
  use(items, k, 0); expect([items.pace(k[1]), k[1].shield]).toEqual([1, 0]);
  const t = [holding('medusa', 10, { team: 0 }), rider(20, { team: 0 }), rider(25, { team: 1 })];
  use(items, t, 0); expect([(t[1].stone ?? 0) > 0, (t[2].stone ?? 0) > 0]).toEqual([false, true]);
});
test('holding the key uses one power only', () => {
  const items = createItems(track, 1), k = [holding('sandals', 10)];
  use(items, k, 0); k[0].power = 'sandals'; use(items, k, 0); expect(k[0].power).toBe('sandals');
  items.step(k, [gas], 1 / 120); use(items, k, 0); expect(k[0].power).toBeUndefined();
});
test('bots use their power after a moment, and keep attacks until someone is in range', () => {
  const items = createItems(track, 1), alone = [holding('bolt', 500), rider(10)];
  for (let i = 0; i < 120 * 4; i++) items.step(alone, [null, gas], 1 / 120);
  expect(alone[0].power).toBe('bolt');
  const chasing = [holding('bolt', 10), rider(50)];
  for (let i = 0; i < 120; i++) items.step(chasing, [null, gas], 1 / 120);
  for (let i = 0; i < 120 * 2; i++) items.step(chasing, [null, gas], 1 / 120);
  expect(chasing[0].power).toBeUndefined();
});
test('teams alternate and score by place', () => {
  expect([0, 1, 2, 3].map(teamOf)).toEqual([0, 1, 0, 1]);
  expect(teamScores([1, 0, 3, 2], [0, 1, 0, 1])).toEqual([8 + 5, 10 + 6]);
});
test('being turned to stone ends a drift without paying it out', () => {
  const items = createItems(track, 1), target = rider(30);
  target.state = { ...target.state, drift: 1, charge: 3 };
  use(items, [holding('medusa', 10), target], 0);
  expect([target.state.drift, target.state.charge, target.state.latch, target.state.stored]).toEqual([0, 0, true, 0]);
});
