import { shapes, triangleCount } from '../src/karts/shapes';
import type { Detail } from '../src/karts/types';

const all = (d: Detail) => {
  const s = shapes(d);
  return [
    s.box([1, 1, 1], [0, 0, 0], 0xff0000), s.ball(0.5, [0, 0, 0], 0xff0000), s.tube(0.2, 0.3, 1, [0, 0, 0], 0xff0000),
    s.limb([0, 0, 0], [0, 1, 0], 0.2, 0xff0000), s.ring(0.4, 0.1, [0, 0, 0], 0xff0000), s.cap(0.4, 0.5, [0, 0, 0], 0xff0000),
    s.profile([[0, 0], [1, 0], [1, 1]], 1, 0xff0000),
  ];
};

test('every shape carries position, normal and colour only, so parts can merge', () => {
  for (const d of ['close', 'far'] as const) {
    for (const g of all(d)) { expect(g.index).toBeNull(); expect(Object.keys(g.attributes).sort()).toEqual(['color', 'normal', 'position']); }
    expect(shapes(d).merge(all(d)).getAttribute('position').count).toBeGreaterThan(0);
  }
});
test('far shapes use fewer triangles', () => all('far').forEach((g, i) => expect(triangleCount(g)).toBeLessThan(triangleCount(all('close')[i]))));
test('limb spans its two points', () => {
  const g = shapes('close').limb([0, 0, 0], [0, 2, 0], 0.2, 0); g.computeBoundingBox();
  expect(g.boundingBox!.min.y).toBeCloseTo(-0.2, 1); expect(g.boundingBox!.max.y).toBeCloseTo(2.2, 1);
});
test('profile is as wide as asked at both detail levels', () => {
  for (const d of ['close', 'far'] as const) {
    const g = shapes(d).profile([[0, 0], [1, 0], [1, 1]], 1.2, 0); g.computeBoundingBox();
    expect(g.boundingBox!.max.x - g.boundingBox!.min.x).toBeCloseTo(1.2, 2);
  }
});
