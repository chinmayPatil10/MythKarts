import { NO_DRIFT } from '../src/drive/drift';
import { startRace } from '../src/drive/race';
import { createBestLap } from '../src/platform/bestLap';
import { boostBar, formatTime, hudScale, ordinal, raceView } from '../src/viewer/raceView';

const memory = (initial?: string) => {
  const map = new Map(initial === undefined ? [] : [['myth-karts-best-lap-2', initial]]);
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
};
test('the best lap is kept and only beaten by a faster one', () => {
  const store = memory(), a = createBestLap(() => store);
  expect(a.get()).toBeNull(); expect(a.offer(65)).toBe(true); expect(a.offer(70)).toBe(false); expect(a.offer(64.5)).toBe(true);
  expect(createBestLap(() => store).get()).toBe(64.5);
});
test('a slower lap in one tab never replaces a faster one saved by another', () => {
  const store = memory('65'), a = createBestLap(() => store), b = createBestLap(() => store);
  expect(b.offer(60)).toBe(true); expect(a.offer(63)).toBe(false);
  expect([a.get(), createBestLap(() => store).get()]).toEqual([60, 60]);
});
test('a best set under the old boost rules is not carried over', () => {
  const old = { getItem: (k: string) => (k === 'myth-karts-best-lap' ? '60' : null), setItem: () => {} };
  expect(createBestLap(() => old).get()).toBeNull();
});
test.each(['', 'abc', '-3', '0', 'Infinity'])('junk %j in storage is no best lap', (junk) =>
  expect(createBestLap(() => memory(junk)).get()).toBeNull());
test('without storage the best lasts for the page', () => {
  const b = createBestLap(() => { throw new Error('blocked'); });
  expect(b.get()).toBeNull(); expect(b.offer(65)).toBe(true); expect(b.get()).toBe(65);
});
test('times', () => {
  expect([formatTime(0, 1), formatTime(88.49, 1), formatTime(59.999, 2), formatTime(64.8, 2)]).toEqual(['0:00.0', '1:28.4', '0:59.99', '1:04.80']);
});
const bar = (stored: number, drift: 0 | 1 = 0, charge = 0) => boostBar({ stored, drift, charge });
test('the bar fills in tenths of a block and never shows more than is stored', () => {
  expect([0, 0.01, 0.6, 1.36, 1.7, 3.39, 3.4].map((s) => bar(s).blocks)).toEqual([0, 0.1, 0.8, 2, 2.5, 4.9, 5]);
});
test('every earned boost shows as a faded stretch', () => {
  expect(bar(1.7, 1, 1.5)).toEqual({ blocks: 2.5, preview: 1.6 });
  expect(bar(0.6, 1, 0.8)).toEqual({ blocks: 0.8, preview: 0.9 });
  expect(bar(0, 1, 0.5)).toEqual({ blocks: 0, preview: 0 });
  expect(bar(3, 1, 9)).toEqual({ blocks: 4.4, preview: 0.6 });
  expect(bar(1.7, 0, 9)).toEqual({ blocks: 2.5, preview: 0 });
});
test('pad boosts are not on the bar, and the label is ready only with stored boost', () => {
  const race = startRace(0, 1000);
  const pad = raceView(race, { ...NO_DRIFT, boost: 0.9, speed: 50 }, null);
  expect([pad.blocks, pad.ready]).toEqual([0, false]);
  expect(raceView(race, { ...NO_DRIFT, stored: 0.6, speed: 50 }, null).ready).toBe(true);
});
test('card scale', () => expect([hudScale(1920, 1080), hudScale(880, 700), hudScale(320, 480)]).toEqual([1, 0.8, 0.6]));
test('the view while racing and when finished', () => {
  const kart = { ...NO_DRIFT, speed: -28 };
  const racing = { ...startRace(0, 1000), started: true, time: 88.45, laps: [64.8] };
  expect(raceView(racing, kart, null)).toEqual({ lap: 2, of: 3, time: '1:28.4', best: '–:––', speed: 101, dial: 0.5, blocks: 0, preview: 0, ready: false, item: null, team: null, place: '1st', field: 1, finish: null });
  const done = { ...racing, time: 200, laps: [70, 64.8, 65.2], finished: true };
  expect(raceView(done, { ...kart, speed: 60 }, 63.123).dial).toBe(1);
  expect(raceView(done, kart, 63.123).best).toBe('1:03.1');
  expect(raceView(done, kart, 63.123).finish).toEqual({ laps: ['1:10.00', '1:04.80', '1:05.20'], total: '3:20.00', fastest: 1, place: '1st', table: [{ name: '', time: '3:20.00', you: true }], teams: null });
});
test('places read as 1st, 2nd, 3rd', () => expect([1, 2, 3, 4, 8, 11, 12].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '8th', '11th', '12th']));
test('the view carries your place, and the results list everyone in order', () => {
  const done = (time: number) => ({ ...startRace(0, 1000), started: true, finished: true, time, progress: 3000, laps: [60, 60, time - 120] });
  const running = { ...startRace(0, 1000), started: true, time: 190, progress: 2900, laps: [64, 64] };
  const karts = [{ name: 'Bolt Racer', race: done(185) }, { name: 'Neon Dart', race: running }, { name: 'Helios Chariot', race: done(181.5) }];
  const view = raceView(karts[0].race, { ...NO_DRIFT, speed: 0 }, null, karts);
  expect([view.place, view.field]).toEqual(['2nd', 3]);
  expect(view.finish?.place).toBe('2nd');
  expect(view.finish?.table).toEqual([
    { name: 'Helios Chariot', time: '3:01.50', you: false },
    { name: 'Bolt Racer', time: '3:05.00', you: true },
    { name: 'Neon Dart', time: 'racing', you: false },
  ]);
  expect(raceView(karts[0].race, { ...NO_DRIFT, speed: 0 }, null).field).toBe(1);
});
