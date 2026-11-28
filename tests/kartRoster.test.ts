import { Box3, type BufferGeometry, Mesh } from 'three';
import { createKart } from '../src/karts/kart';
import { ROSTER } from '../src/karts/roster';
import { triangleCount } from '../src/karts/shapes';
import type { KartModel } from '../src/karts/types';

const slots = (m: KartModel) => [m.slots.body, m.slots.engine, m.slots.flair, m.slots.driver];
const extras = (m: KartModel) => [m.glow, m.glass].filter((g): g is BufferGeometry => !!g);
const placed = (m: KartModel) => [
  m.slots.body, ...(['engine', 'flair', 'driver'] as const).map((n) => m.slots[n].clone().translate(...m.anchors[n])),
  ...extras(m), ...m.wheels.map((w) => w.geometry.clone().translate(...w.position)),
];
const total = (m: KartModel) => [...slots(m), ...extras(m), ...m.wheels.map((w) => w.geometry)].reduce((n, g) => n + triangleCount(g), 0);
const bounds = (m: KartModel) => {
  const box = new Box3();
  for (const g of placed(m)) { g.computeBoundingBox(); box.union(g.boundingBox!); }
  return box;
};

test('twelve karts, four to an era, each with its own name', () => {
  expect(ROSTER.length).toBe(12); expect(new Set(ROSTER.map((k) => k.name)).size).toBe(12);
  for (const era of ['greek', 'toy', 'future']) expect(ROSTER.filter((k) => k.era === era).length).toBe(4);
  expect(ROSTER[0].name).toBe('Bolt Racer');
});
describe.each(ROSTER)('$name', ({ era, build }) => {
  test('stays within its triangle limits', () => {
    const [close, far] = era === 'greek' ? [13000, 4000] : [7000, 1600];
    expect(total(build('close'))).toBeLessThanOrEqual(close); expect(total(build('far'))).toBeLessThanOrEqual(far);
    expect(total(build('far'))).toBeLessThan(total(build('close')));
  });
  test('fits the shared kart size, stands on or above the road, and fills every slot', () => {
    for (const detail of ['close', 'far'] as const) {
      const m = build(detail), box = bounds(m);
      expect(box.min.y).toBeGreaterThanOrEqual(-0.001);
      expect(box.max.z - box.min.z).toBeLessThan(5.2); expect(box.max.z - box.min.z).toBeGreaterThan(3.2);
      expect(box.max.x - box.min.x).toBeLessThan(3.9);
      expect(Math.abs(box.max.z + box.min.z) / 2).toBeLessThan(0.8); // centred on its origin
      for (const g of slots(m)) expect(triangleCount(g)).toBeGreaterThan(0);
      for (const w of m.wheels) expect(w.position[1]).toBeCloseTo(w.radius, 5);
      expect(m.wheels.length).toBe(era === 'future' ? 0 : era === 'greek' ? 2 : 4);
      expect(m.hover !== undefined).toBe(era === 'future');
    }
  });
  test('can be drawn: parts merge into one body with outlines when close', () => {
    const kart = createKart(build); kart.setDetail(true); kart.update(0.1, 10, 1);
    let outlines = 0;
    kart.group.traverse((o) => { if (o.name === 'outline' && o.visible) outlines++; });
    expect(outlines).toBe(1 + build('close').wheels.length);
    expect((kart.group.getObjectByName('body') as Mesh).geometry.getAttribute('outlineNormal')).toBeDefined();
  });
});
test('chariot animals swing their legs only while moving', () => {
  for (const { build, name } of ROSTER.filter((k) => k.era === 'greek')) {
    const swing = build('close').slots.body.getAttribute('swing');
    expect(Array.from({ length: swing.count }, (_, i) => swing.getX(i)).some((a) => a > 0), name).toBe(true);
    const kart = createKart(build), gait = () => kart.gait();
    kart.update(0.5, 0, 0); expect(gait().amount).toBe(0);
    kart.update(0.5, 20, 0); expect(gait().amount).toBe(1); const before = gait().phase;
    kart.update(0.1, 20, 0); expect(gait().phase).not.toBe(before);
  }
});
test('two chariots keep their own stride', () => {
  const horses = ROSTER.find((k) => k.era === 'greek')!, a = createKart(horses.build), b = createKart(horses.build);
  a.update(0.1, 20, 0); expect(a.gait().phase).not.toBe(b.gait().phase);
});
test('hover craft bob and carry a light patch instead of wheels', () => {
  const craft = ROSTER.find((k) => k.era === 'future')!, kart = createKart(craft.build);
  expect(kart.group.getObjectByName('pool')).toBeDefined(); expect(kart.group.getObjectByName('glass')).toBeDefined();
  const body = kart.group.getObjectByName('body')!, heights = new Set<number>();
  for (let i = 0; i < 20; i++) { kart.update(0.1, 5, 0); heights.add(body.parent!.position.y); }
  expect(heights.size).toBeGreaterThan(5);
  for (const y of heights) expect(Math.abs(y)).toBeLessThan(0.15);
});
