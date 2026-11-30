import { currentLap, distanceAlong, startRace, stepRace, type Race } from '../src/drive/race';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';

const L = 1000;
/** Moves `metres` (negative = backwards) at 1 m per step. */
const move = (r: Race, metres: number) => {
  for (let i = 0; i < Math.abs(metres); i++) r = stepRace(r, (r.at + Math.sign(metres) + L) % L, L);
  return r;
};
const grid = () => startRace(L - 26, L);

test('the grid is behind the line and the clock waits', () => {
  const r = move(grid(), 20);
  expect([r.progress, r.started, r.time, currentLap(r)]).toEqual([-6, false, 0, 1]);
});
test('the clock starts at the first crossing and counts fixed steps', () => {
  const r = move(grid(), 26 + 120);
  expect(r.started).toBe(true); expect(r.time).toBeCloseTo(1, 9); expect(r.laps).toEqual([]);
});
test('three laps finish the race and freeze the times', () => {
  let r = move(grid(), 26 + L);
  expect(r.laps.length).toBe(1); expect(r.laps[0]).toBeCloseTo(L / 120, 9); expect(currentLap(r)).toBe(2);
  r = move(r, 2 * L);
  expect([r.laps.length, r.finished, currentLap(r)]).toEqual([3, true, 3]);
  const done = move(r, L);
  expect([done.time, done.laps]).toEqual([r.time, r.laps]);
  expect(r.laps.reduce((a, b) => a + b)).toBeCloseTo(r.time, 9);
});
test('reversing over the line neither restarts the clock nor earns a lap', () => {
  let r = move(grid(), 40);
  for (let i = 0; i < 5; i++) r = move(move(r, -30), 30);
  expect(r.laps).toEqual([]); expect(r.time).toBeCloseTo((14 + 300) / 120, 9);
});
test('driving backwards round the lap and crossing forward earns nothing', () => {
  const r = move(move(grid(), 30), -600);
  expect(move(r, 700).laps).toEqual([]);
});
test('reversing after a lap keeps the lap number', () => {
  const r = move(move(grid(), 26 + L), -50);
  expect([currentLap(r), r.laps.length]).toEqual([2, 1]);
  expect(move(r, 50 + L - 1).laps.length).toBe(1); expect(move(r, 50 + L).laps.length).toBe(2);
});
test('distance along the track is continuous and wraps at the line', () => {
  const track = buildTrack(OLYMPUS_POINTS), s = track.samples[10];
  const at = distanceAlong(track, s.pos.x + s.tangent.x * 0.5, s.pos.z + s.tangent.z * 0.5, 10);
  expect(at).toBeGreaterThan(s.dist + 0.4); expect(at).toBeLessThan(s.dist + 0.6);
  const first = track.samples[0];
  expect(distanceAlong(track, first.pos.x - first.tangent.x, first.pos.z - first.tangent.z, 0)).toBeGreaterThan(track.length - 1.2);
});
test('a race can be one lap or five', () => {
  let one = move(startRace(L - 26, L, 1), 26 + L);
  expect([one.finished, one.laps.length, currentLap(one)]).toEqual([true, 1, 1]);
  const five = move(startRace(L - 26, L, 5), 26 + 3 * L);
  expect([five.finished, currentLap(five)]).toEqual([false, 4]);
});
