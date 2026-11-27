import { mulberry32 } from '../src/core/random';
import { valueNoise2D, fbm2D } from '../src/core/noise';

test('mulberry32 is deterministic', () => {
  const a = mulberry32(1337), b = mulberry32(1337);
  expect([a(), a(), a()]).toEqual([b(), b(), b()]);
});
test('mulberry32 stays in [0, 1)', () => {
  const r = mulberry32(42);
  for (let i = 0; i < 10000; i++) { const v = r(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
});
test('value noise stays in range and is continuous', () => {
  const n = valueNoise2D(1337);
  for (let i = 0; i < 1000; i++) {
    const x = i * 0.37, z = i * 0.11, v = n(x, z);
    expect(v).toBeGreaterThanOrEqual(-1); expect(v).toBeLessThanOrEqual(1);
    expect(Math.abs(n(x + 0.001, z) - v)).toBeLessThan(0.01);
  }
});
test('different seeds give different noise', () => {
  expect(valueNoise2D(1)(3.5, 7.25)).not.toBe(valueNoise2D(2)(3.5, 7.25));
});
test('fbm is deterministic and in range', () => {
  const n = valueNoise2D(1337);
  expect(fbm2D(n, 12.5, -40.25, 5)).toBe(fbm2D(n, 12.5, -40.25, 5));
  expect(Math.abs(fbm2D(n, 3, 4, 5))).toBeLessThanOrEqual(1);
});
