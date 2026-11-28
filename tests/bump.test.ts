import { resolveBumps } from '../src/drive/bump';
import { NO_DRIFT } from '../src/drive/drift';
import type { KartState } from '../src/drive/handling';

/** A kart at (x, z) driving along `heading` (0 = +Z) at `speed`. */
const kart = (x: number, z: number, speed = 0, heading = 0): KartState =>
  ({ x, z, vx: Math.sin(heading) * speed, vz: Math.cos(heading) * speed, heading, speed, steer: 0, ...NO_DRIFT });

test('karts that do not touch are left alone', () => {
  const field = [kart(0, 0, 20), kart(3, 0, 10), kart(0, 6, 5)];
  expect(resolveBumps(field)).toEqual(field);
});
test('side by side karts are pushed apart equally and keep their speed', () => {
  const [a, b] = resolveBumps([kart(0, 0, 20), kart(2, 0, 20)]);
  expect(b.x - a.x).toBeCloseTo(2.8, 6); expect(a.x + b.x).toBeCloseTo(2, 6);
  expect(a.speed).toBeCloseTo(20, 6); expect(b.speed).toBeCloseTo(20, 6);
});
test('a rear-end bump slows the kart behind and speeds up the one in front', () => {
  const [back, front] = resolveBumps([kart(0, 0, 40), kart(0, 4.6, 20)]);
  expect(front.z - back.z).toBeCloseTo(5.2, 6);
  expect(back.speed).toBeCloseTo(40 - 14, 6); expect(front.speed).toBeCloseTo(20 + 14, 6);
  expect(back.vz).toBeCloseTo(26, 6);
});
test('karts already moving apart keep their speeds', () => {
  const [back, front] = resolveBumps([kart(0, 0, 10), kart(0, 4.6, 30)]);
  expect([back.speed, front.speed]).toEqual([10, 30]);
});
test('karts in exactly the same place still come apart', () => {
  const [a, b] = resolveBumps([kart(1, 1, 10), kart(1, 1, 10)]);
  expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(2.8, 6);
  for (const k of [a, b]) for (const v of [k.x, k.z, k.vx, k.vz, k.speed]) expect(Number.isFinite(v)).toBe(true);
});
