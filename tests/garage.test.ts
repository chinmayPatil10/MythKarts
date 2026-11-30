import { NO_DRIFT } from '../src/drive/drift';
import { STEP, stepKart, type KartState } from '../src/drive/handling';
import { createGarage, REWARDS } from '../src/game/garage';
import { createKart } from '../src/karts/kart';
import { customDesign, encodeBuild, PARTS, parseBuild, statsFor, STOCK } from '../src/karts/custom';
import { ROSTER } from '../src/karts/roster';
import { triangleCount } from '../src/karts/shapes';

const memory = (start = '') => { let v = start || null; return { get: () => v, set: (x: string) => { v = x; } }; };

test('every part trades: no part only gives, and none changes a stat by more than 8 %', () => {
  expect(PARTS.length).toBe(12);
  for (const p of PARTS) {
    const values = Object.values(p.stats);
    expect(Math.max(...values)).toBeGreaterThan(0); expect(Math.min(...values)).toBeLessThan(0);
    for (const v of values) expect(Math.abs(v)).toBeLessThanOrEqual(0.08);
  }
});
test('a stock build changes nothing; parts add up', () => {
  expect(statsFor(STOCK)).toEqual({ speed: 1, accel: 1, grip: 1, boost: 1 });
  const s = statsFor({ wheels: 'slicks', engine: 'jets', flair: 'wing' });
  expect([s.speed, s.accel, s.grip, s.boost].map((v) => +v.toFixed(2))).toEqual([0.99, 1, 1, 1.08]);
});
test('builds travel as short text, and junk becomes stock', () => {
  const b = { wheels: 'drag', engine: 'stock', flair: 'horns' };
  expect(parseBuild(encodeBuild(b))).toEqual(b);
  expect(parseBuild('nonsense')).toEqual(STOCK); expect(parseBuild('jets.slicks.orb')).toEqual(STOCK); // wrong slots
});
test('any part fits any body, close and far, and still draws', () => {
  for (const body of ROSTER) for (const part of PARTS) {
    const build = { ...STOCK, [part.slot]: part.id };
    const design = customDesign(body.id, build);
    for (const detail of ['close', 'far'] as const) {
      const m = design.build(detail);
      expect(m.wheels.length).toBe(body.build(detail).wheels.length);
      for (const w of m.wheels) expect(w.position[1]).toBeCloseTo(w.radius, 5);
      expect(triangleCount(m.slots.body)).toBeGreaterThan(0);
    }
    const kart = createKart(design.build); kart.setDetail(true); kart.update(0.1, 5, 0);
  }
});
test('the same build is the same design; stock is the roster kart itself', () => {
  expect(customDesign('pod', STOCK)).toBe(ROSTER.find((d) => d.id === 'pod'));
  const b = { ...STOCK, engine: 'rocket' };
  expect(customDesign('cherry', b)).toBe(customDesign('cherry', { ...b }));
});
test('top speed, acceleration, grip and boost earning follow the stats', () => {
  const still: KartState = { x: 0, z: 0, vx: 0, vz: 0, heading: 0, speed: 0, steer: 0, ...NO_DRIFT };
  const run = (s: KartState, seconds: number, stats = statsFor(STOCK), drift = false) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) s = stepKart(s, { throttle: true, brake: false, steer: drift ? 1 : 0, drift }, 0, 1, false, 1, stats);
    return s;
  };
  const quick = { speed: 1.03, accel: 1.04, grip: 1, boost: 1.08 };
  expect(run(still, 10, quick).speed).toBeCloseTo(45 * 1.03, 5);
  expect(run(still, 1, quick).speed).toBeCloseTo(20 * 1.04, 1);
  const fast = run(still, 10);
  expect(run(fast, 0.5, quick, true).charge).toBeCloseTo(run(fast, 0.5, statsFor(STOCK), true).charge * 1.08, 5);
});
test('coins come from races by place; parts are bought once and then fitted', () => {
  const store = memory(), g = createGarage(store);
  expect(g.coins()).toBe(0); expect(g.buy('slicks')).toBe(false);
  g.reward(1); g.reward(2); expect(g.coins()).toBe(REWARDS[0] + REWARDS[1]);
  expect(g.fit('bolt', 'slicks')).toBe(false);
  expect(g.buy('slicks')).toBe(true); expect(g.coins()).toBe(30); expect(g.buy('slicks')).toBe(false);
  expect(g.fit('cherry', 'slicks')).toBe(true); expect(g.build('cherry').wheels).toBe('slicks'); expect(g.build('bolt').wheels).toBe('stock');
  g.unfit('cherry', 'wheels'); expect(g.build('cherry').wheels).toBe('stock'); g.fit('cherry', 'slicks');
  const again = createGarage(store); expect([again.coins(), again.owns('slicks'), again.build('cherry').wheels]).toEqual([30, true, 'slicks']);
});
test('a save code moves the garage, and a damaged one is refused', () => {
  const a = createGarage(memory()); a.reward(1); a.reward(1); a.buy('wing');
  const b = createGarage(memory()); expect(b.load(a.code())).toBe(true); expect([b.coins(), b.owns('wing')]).toEqual([100, true]);
  expect(b.load('not a code')).toBe(false); expect(b.coins()).toBe(100);
});
test.each(['', '{', '{"coins":-5}', '{"coins":1e99,"owned":["nope"],"builds":7}', 'null'])('junk save %j starts afresh or is tidied', (junk) => {
  const g = createGarage(memory(junk));
  expect(g.coins()).toBeGreaterThanOrEqual(0); expect(g.coins()).toBeLessThanOrEqual(1_000_000); expect(g.owns('nope')).toBe(false);
  expect(g.build('bolt')).toEqual(STOCK);
});
test('a watched ad adds a bonus', () => {
  const g = createGarage(memory()); g.reward(1); g.bonus(100); expect(g.coins()).toBe(200);
  g.bonus(-50); expect(g.coins()).toBe(200);
});
