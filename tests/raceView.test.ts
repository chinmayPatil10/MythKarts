import { boostFor, NO_DRIFT } from '../src/drive/drift';
import { startRace } from '../src/drive/race';
import { createBestLap } from '../src/platform/bestLap';
import { boostBlocks, formatTime, hudScale, raceView } from '../src/viewer/raceView';

const memory = (initial?: string) => {
  const map = new Map(initial === undefined ? [] : [['myth-karts-best-lap', initial]]);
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
test.each(['', 'abc', '-3', '0', 'Infinity'])('junk %j in storage is no best lap', (junk) =>
  expect(createBestLap(() => memory(junk)).get()).toBeNull());
test('without storage the best lasts for the page', () => {
  const b = createBestLap(() => { throw new Error('blocked'); });
  expect(b.get()).toBeNull(); expect(b.offer(65)).toBe(true); expect(b.get()).toBe(65);
});
test('times', () => {
  expect([formatTime(0, 1), formatTime(88.49, 1), formatTime(59.999, 2), formatTime(64.8, 2)]).toEqual(['0:00.0', '1:28.4', '0:59.99', '1:04.80']);
});
test('boost blocks fill with charge and drain with boost', () => {
  const at = (drift: 0 | 1, charge: number, boost: number) => boostBlocks({ drift, charge, boost });
  expect([at(0, 0, 0), at(1, 0, 0), at(1, 1.2, 0), at(1, 9, 0), at(0, 0, 1.7), at(0, 0, 0.6), at(0, 0, 0.01)]).toEqual([0, 0, 2, 5, 5, 2, 1]);
});
test('the bar is full only once the longest boost is earned', () => {
  for (const charge of [0.5, 1.5, 2, 2.39]) expect(boostBlocks({ drift: 1, charge, boost: 0 })).toBeLessThan(5);
  const full = boostBlocks({ drift: 1, charge: 2.41, boost: 0 });
  expect([full, boostFor(2.41)]).toEqual([5, 1.7]);
});
test('card scale', () => expect([hudScale(1920, 1080), hudScale(880, 700), hudScale(320, 480)]).toEqual([1, 0.8, 0.6]));
test('the view while racing and when finished', () => {
  const kart = { ...NO_DRIFT, speed: -28 };
  const racing = { ...startRace(0, 1000), started: true, time: 88.45, laps: [64.8] };
  expect(raceView(racing, kart, null)).toEqual({ lap: 2, time: '1:28.4', best: '–:––', speed: 101, dial: 0.5, blocks: 0, finish: null });
  const done = { ...racing, time: 200, laps: [70, 64.8, 65.2], finished: true };
  expect(raceView(done, { ...kart, speed: 60 }, 63.123).dial).toBe(1);
  expect(raceView(done, kart, 63.123).best).toBe('1:03.1');
  expect(raceView(done, kart, 63.123).finish).toEqual({ laps: ['1:10.00', '1:04.80', '1:05.20'], total: '3:20.00', fastest: 1 });
});
