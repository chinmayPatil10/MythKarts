import { cuesFor } from '../src/audio/cues';
import { createSound, engineFrequency, MELODY, noteFrequency } from '../src/audio/sound';

type Param = { value: number; setValueAtTime(v: number, t: number): void; setTargetAtTime(v: number, t: number, c: number): void; linearRampToValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void };
/** A stand-in for the browser's audio that counts what is made and when it starts. */
function fakeAudio() {
  const log = { oscillators: [] as { at: number; frequency: Param }[], gains: [] as Param[], made: 0, state: 'running' };
  const param = (v = 0): Param => {
    const p = { value: v, setValueAtTime(x: number) { p.value = x; }, setTargetAtTime(x: number) { p.value = x; }, linearRampToValueAtTime(x: number) { p.value = x; }, exponentialRampToValueAtTime(x: number) { p.value = x; } };
    return p;
  };
  const node = <T extends object>(extra: T) => ({ connect() { return this; }, disconnect() {}, ...extra });
  const context = {
    currentTime: 0, sampleRate: 8000, destination: node({}),
    createGain() { const gain = param(1); log.gains.push(gain); return node({ gain }); },
    createOscillator() { const o = { at: -1, frequency: param(440) }; log.oscillators.push(o); return node({ type: 'sine', frequency: o.frequency, start: (t = 0) => { o.at = t; }, stop() {} }); },
    createBiquadFilter: () => node({ type: 'lowpass', frequency: param(350), Q: param(1) }),
    createBuffer: (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => node({ buffer: null, loop: false, start() {}, stop() {} }),
    resume: async () => {}, suspend: async () => {},
  };
  return { context: context as unknown as AudioContext, raw: context, log, make: () => { log.made++; return context as unknown as AudioContext; } };
}
const memory = (v: string | null = null) => ({ get: () => v, set: (x: string) => { v = x; } });
const quiet = { driving: false, speed: 0, drifting: false, boosting: false };

test('the engine rises with speed and again with boost', () => {
  expect(engineFrequency(0, false)).toBeLessThan(engineFrequency(20, false));
  expect(engineFrequency(20, false)).toBeLessThan(engineFrequency(45, false));
  expect(engineFrequency(45, true)).toBeGreaterThan(engineFrequency(45, false));
  expect(engineFrequency(-9, false)).toBe(engineFrequency(9, false));
});
test('nothing is made until the first press, and only once', () => {
  const a = fakeAudio(), s = createSound(a.make, memory());
  s.update(quiet); s.cue('go'); expect(a.log.made).toBe(0);
  s.unlock(); s.unlock(); expect(a.log.made).toBe(1);
});
test('mute silences everything and is remembered', () => {
  const store = memory(), a = fakeAudio(), s = createSound(a.make, store);
  s.unlock(); const master = a.log.gains[0];
  expect(master.value).toBeGreaterThan(0);
  expect(s.toggle()).toBe(true); expect(master.value).toBe(0); expect(store.get()).toBe('yes');
  const again = fakeAudio(), t = createSound(again.make, store); expect(t.muted()).toBe(true); t.unlock(); expect(again.log.gains[0].value).toBe(0);
  expect(t.toggle()).toBe(false); expect(again.log.gains[0].value).toBeGreaterThan(0);
});
test('the engine follows the kart and stops on the menu', () => {
  const a = fakeAudio(), s = createSound(a.make, memory()); s.unlock();
  const engine = a.log.oscillators[0], level = a.log.gains[2];
  s.update({ driving: true, speed: 30, drifting: false, boosting: false });
  expect(engine.frequency.value).toBeCloseTo(engineFrequency(30, false), 5); expect(level.value).toBeGreaterThan(0);
  s.update(quiet); expect(level.value).toBe(0);
});
test('music notes are scheduled a little ahead and loop', () => {
  const a = fakeAudio(), s = createSound(a.make, memory()); s.unlock();
  const before = a.log.oscillators.length;
  s.update(quiet); const first = a.log.oscillators.length - before; expect(first).toBeGreaterThan(0);
  s.update(quiet); expect(a.log.oscillators.length - before).toBe(first); // already scheduled
  for (let t = 0; t < 20; t += 0.05) { a.raw.currentTime = t; s.update(quiet); }
  const times = a.log.oscillators.slice(before).map((o) => o.at);
  expect(times.length).toBeGreaterThan(MELODY.length); expect(Math.max(...times)).toBeLessThan(20.5);
});
test('a long pause does not play the missed notes all at once', () => {
  const a = fakeAudio(), s = createSound(a.make, memory()); s.unlock(); s.update(quiet);
  const before = a.log.oscillators.length; a.raw.currentTime = 600; s.update(quiet);
  expect(a.log.oscillators.length - before).toBeLessThan(6);
});
test('cues play, but not when muted', () => {
  const a = fakeAudio(), s = createSound(a.make, memory()); s.unlock();
  for (const name of ['click', 'count', 'go', 'item', 'use', 'bump', 'finish'] as const) { const n = a.log.oscillators.length; s.cue(name); expect(a.log.oscillators.length).toBeGreaterThan(n); }
  s.toggle(); const n = a.log.oscillators.length; s.cue('go'); expect(a.log.oscillators.length).toBe(n);
});
test('audio that cannot start leaves the game silent and working', () => {
  const s = createSound(() => { throw new Error('no audio'); }, memory());
  expect(() => { s.unlock(); s.update(quiet); s.cue('go'); s.toggle(); }).not.toThrow();
});
test('note names give the right pitches', () => { expect(noteFrequency(69)).toBe(440); expect(noteFrequency(81)).toBe(880); });
test('cues follow what changes between frames', () => {
  const still = { count: null, power: undefined, hits: 0, finished: false, screen: 'title:0' };
  expect(cuesFor(still, still)).toEqual([]);
  expect(cuesFor(still, { ...still, count: '3' })).toEqual(['count']);
  expect(cuesFor({ ...still, count: '1' }, { ...still, count: 'GO' })).toEqual(['go']);
  expect(cuesFor(still, { ...still, power: 'bolt' })).toEqual(['item']);
  expect(cuesFor({ ...still, power: 'bolt' }, { ...still, hits: 1, finished: true })).toEqual(['use', 'bump', 'finish']);
  expect(cuesFor(still, { ...still, screen: 'title:1' })).toEqual(['click']);
});
test('a hidden tab goes quiet at once, and comes back', () => {
  const a = fakeAudio(); let suspended = 0, resumed = 0;
  a.raw.suspend = async () => { suspended++; }; a.raw.resume = async () => { resumed++; };
  const s = createSound(a.make, memory()); s.hide(true); expect(suspended).toBe(0);
  s.unlock(); s.hide(true); expect(suspended).toBe(1); s.hide(false); expect(resumed).toBe(2);
});
