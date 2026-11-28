import { Box3, Vector3 } from 'three';
import { boltRacer } from '../src/karts/boltRacer';
import { triangleCount } from '../src/karts/shapes';
import type { KartModel } from '../src/karts/types';

const placed = (m: KartModel) => [
  m.slots.body, ...(['engine', 'flair', 'driver'] as const).map((n) => m.slots[n].clone().translate(...m.anchors[n])),
  ...m.wheels.map((w) => w.geometry.clone().translate(...w.position)),
];
const total = (m: KartModel) => Object.values(m.slots).reduce((n, g) => n + triangleCount(g), 0) + m.wheels.reduce((n, w) => n + triangleCount(w.geometry), 0);

test('triangle limits', () => {
  expect(total(boltRacer('close'))).toBeLessThanOrEqual(7000);
  expect(total(boltRacer('far'))).toBeLessThanOrEqual(1600);
});
test('every slot has geometry', () => {
  for (const d of ['close', 'far'] as const) for (const g of Object.values(boltRacer(d).slots)) expect(triangleCount(g)).toBeGreaterThan(0);
});
test('nothing is below the road and the kart is kart sized', () => {
  for (const d of ['close', 'far'] as const) {
    const box = new Box3();
    for (const g of placed(boltRacer(d))) { g.computeBoundingBox(); box.union(g.boundingBox!); }
    expect(box.min.y).toBeGreaterThanOrEqual(-0.001);
    expect(box.max.z - box.min.z).toBeGreaterThan(3.5); expect(box.max.z - box.min.z).toBeLessThan(4.8);
    expect(box.max.x - box.min.x).toBeLessThan(3.6);
  }
});
test('two front and two rear wheels touch the road', () => {
  const w = boltRacer('close').wheels;
  expect(w.filter((x) => x.front).length).toBe(2); expect(w.length).toBe(4);
  for (const x of w) expect(x.position[1]).toBeCloseTo(x.radius, 5);
});
test('parts sit around their own anchor so they can move to another kart', () => {
  const g = boltRacer('close').slots.engine; g.computeBoundingBox();
  expect(g.boundingBox!.getCenter(new Vector3()).length()).toBeLessThan(1);
});
