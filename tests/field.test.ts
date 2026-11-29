import { WORLD_SEED } from '../src/config';
import { botInput, botPace } from '../src/drive/bots';
import { createField, standings } from '../src/drive/field';
import { createGround } from '../src/drive/ground';
import type { DriveInput } from '../src/drive/input';
import { createLimits } from '../src/drive/limits';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { buildWater } from '../src/terrain/water';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';

const track = buildTrack(OLYMPUS_POINTS), water = buildWater(WORLD_SEED), heights = buildHeightField(buildRoadField(track), WORLD_SEED, water);
const ground = createGround(track, heights, water), limits = createLimits(track, water);
const field = (bots: number) => createField(track, ground, limits, bots);
const idle: DriveInput = { throttle: false, brake: false, steer: 0 };

test('the grid: four rows behind the line, the player last on the left', () => {
  const f = field(7);
  expect(f.karts.length).toBe(8);
  const rows = f.karts.map((k) => Math.round(-k.race.progress)).sort((a, b) => a - b);
  expect(rows).toEqual([5, 5, 12, 12, 19, 19, 26, 26].map((r) => expect.closeTo(r, -0.5)));
  const me = f.karts[0];
  expect(-me.race.progress).toBeGreaterThan(24); expect(track.lateral(me.state.x, me.state.z, me.index)).toBeCloseTo(3.5, 0);
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++)
    expect(Math.hypot(f.karts[i].state.x - f.karts[j].state.x, f.karts[i].state.z - f.karts[j].state.z)).toBeGreaterThan(5);
});
test('bots ease off when ahead and push when behind, within 10 %', () => {
  expect(botPace(0, 1)).toBeCloseTo(1.05, 9);
  expect(botPace(150, 1)).toBeCloseTo(0.945, 9); expect(botPace(900, 1)).toBeCloseTo(0.945, 9);
  expect(botPace(-150, 1)).toBeCloseTo(1.155, 9); expect(botPace(0, 0.95)).toBeCloseTo(0.9975, 9);
});
test('a bot steers toward its lane and lifts off for a sharp turn at speed', () => {
  const k = field(1).karts[1];
  const straight = botInput(track, k.state, k.index, track.lateral(k.state.x, k.state.z, k.index));
  expect([straight.throttle, straight.steer]).toEqual([true, 0]);
  expect(botInput(track, k.state, k.index, 6).steer).toBe(1); expect(botInput(track, k.state, k.index, -6).steer).toBe(-1);
  const sideways = botInput(track, { ...k.state, heading: k.state.heading + 1.2, speed: 40 }, k.index, 0);
  expect([sideways.throttle, sideways.steer]).toEqual([false, -1]);
});
test('seven bots finish three laps on the course, never stuck for long', () => {
  const f = field(7);
  let still = 0;
  const slow = new Array<number>(8).fill(0);
  for (let k = 0; k < 120 * 300 && !f.karts.slice(1).every((x) => x.race.finished); k++) {
    f.step(idle, 1);
    f.karts.forEach((x, i) => {
      if (!i) return;
      slow[i] = Math.abs(x.state.speed) < 4 && x.race.started ? slow[i] + 1 : 0;
      still = Math.max(still, slow[i]);
      expect(Math.abs(track.lateral(x.state.x, x.state.z, x.index))).toBeLessThan(limits.limitAt(x.state.x, x.state.z, x.index) + 2);
    });
  }
  const bots = f.karts.slice(1);
  expect(bots.every((x) => x.race.finished)).toBe(true);
  for (const x of bots) for (const lap of x.race.laps) { expect(lap).toBeGreaterThan(50); expect(lap).toBeLessThan(95); }
  expect(still).toBeLessThan(120 * 3);
  expect(f.returns()).toBeLessThan(8);
}, 120_000);
test('a bot alone laps cleanly', () => {
  const f = field(1);
  let hits = 0;
  for (let k = 0; k < 120 * 260 && !f.karts[1].race.finished; k++) hits += f.step(idle, 1).filter((e) => e.hit && e.kart === 1).length;
  expect(f.karts[1].race.finished).toBe(true); expect(hits).toBeLessThan(3); expect(f.returns()).toBe(0);
}, 60_000);
test('standings put finishers first by time, then the rest by distance', () => {
  const at = (progress: number, finished = false, time = 0) => ({ race: { progress, finished, time } });
  expect(standings([at(100), at(500), at(9000, true, 200), at(9000, true, 190), at(-10)])).toEqual([3, 2, 1, 0, 4]);
});
test('a bot that stays stuck is put back after two seconds, and restart restores the grid', () => {
  const f = field(1), start = f.karts.map((k) => ({ ...k.state }));
  let at = -1;
  for (let k = 0; k < 120 * 4 && at < 0; k++) {
    f.karts[1].state = { ...f.karts[1].state, speed: 0, vx: 0, vz: 0 };
    if (f.step(idle, 1).some((e) => e.returned && e.kart === 1)) at = k;
  }
  expect(at).toBeGreaterThan(220); expect(at).toBeLessThan(260);
  f.restart();
  expect(f.karts.map((k) => k.state)).toEqual(start); expect(f.karts.every((k) => !k.race.started)).toBe(true); expect(f.returns()).toBe(0);
});
test('a bot steers round a kart in its way even when that kart is a lap behind', () => {
  const f = field(1), at = (i: number, lateral: number) => {
    const s = track.samples[i];
    return { ...ground.returnPose(i), x: s.pos.x + s.normal.x * lateral, z: s.pos.z + s.normal.z * lateral };
  };
  const [me, bot] = f.karts;
  bot.state = bot.previous = at(300, -3); bot.index = 300; bot.lane = -3; bot.race = { ...bot.race, at: track.samples[300].dist, progress: track.length + track.samples[300].dist };
  me.state = me.previous = at(305, -3); me.index = 305; me.race = { ...me.race, at: track.samples[305].dist, progress: track.samples[305].dist };
  for (let k = 0; k < 40; k++) f.step(idle, 0);
  expect(Math.abs(bot.lane - -3)).toBeGreaterThan(1);
});
