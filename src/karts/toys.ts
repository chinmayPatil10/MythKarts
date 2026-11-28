import { PALETTE } from '../config';
import { driver } from './driver';
import { assemble, axles, bolts, COLOURS, tyre } from './parts';
import { paint, shapes, type Shapes } from './shapes';
import type { KartBuilder } from './types';

const steering = (s: Shapes, y: number, z: number) => paint(s.torus(0.24, 0.055, 13).rotateX(-0.45).translate(0, y, z), PALETTE.ink);

export const monsterHopper: KartBuilder = (detail) => {
  const s = shapes(detail), { steel, cream, white, blue, green } = COLOURS, { ink, orange, sun } = PALETTE, sides = [1, -1];
  const big = tyre(s, 0.85, 0.8, orange);
  return assemble({
    body: s.merge([
      s.profile([[-1.4, 1.0], [1.5, 1.0], [1.7, 1.25], [1.35, 1.55], [0.6, 1.6], [0.35, 1.35], [-0.85, 1.35], [-1.4, 1.55]], 1.6, green),
      s.box([1.2, 0.35, 2.7], [0, 0.88, 0], ink),
      s.box([2.0, 0.28, 0.35], [0, 1.0, 1.8], steel),
      steering(s, 1.58, 0.35),
    ]),
    engine: s.merge(sides.map((x) => s.tube(0.14, 0.14, 1.0, [x * 0.6, 1.75, -1.45], steel))),
    flair: s.merge([
      ...sides.flatMap((x) => [
        s.limb([x * 0.75, 1.45, -0.95], [x * 0.7, 2.65, -0.75], 0.09, steel), s.limb([x * 0.7, 2.65, -0.75], [x * 0.72, 1.55, 0.55], 0.08, steel),
        s.ball(0.15, [x * 0.5, 1.45, 1.62], cream),
      ]),
      s.limb([0.7, 2.65, -0.75], [-0.7, 2.65, -0.75], 0.09, steel),
      ...[-0.45, -0.15, 0.15, 0.45].map((x) => s.ball(0.14, [x, 2.8, -0.75], sun)),
      ...bolts(s, 0.82, 1.28, 0, 0.95, white),
    ]),
    driver: driver(detail, 'racer', blue, green),
    anchors: { engine: [0, 1.75, -1.45], flair: [0, 2.0, -0.2], driver: [0, 1.25, -0.35] },
    wheels: axles({ geometry: big, x: 1.35, radius: 0.85, z: 1.15 }, { geometry: big, x: 1.35, radius: 0.85, z: -1.1 }),
  });
};

export const cherryRoadster: KartBuilder = (detail) => {
  const s = shapes(detail), { steel, cream, gold, red, brown } = COLOURS, { ink } = PALETTE, sides = [1, -1];
  const fender = (r: number, thickness: number, x: number, y: number, z: number) =>
    paint(s.torus(r, thickness, 13, Math.PI).rotateY(Math.PI / 2).translate(x, y, z), cream);
  return assemble({
    body: s.merge([
      s.limb([0, 0.78, 0.65], [0, 0.72, 1.65], 0.52, red), s.limb([0, 0.8, -1.2], [0, 0.8, -0.95], 0.62, red),
      s.box([1.35, 0.5, 1.5], [0, 0.62, -0.35], red), s.box([1.55, 0.14, 3.2], [0, 0.36, 0.1], ink),
      ...sides.flatMap((x) => [fender(0.64, 0.13, x * 1.18, 0.52, 1.25), fender(0.72, 0.14, x * 1.2, 0.58, -1.05), s.box([0.4, 0.14, 1.2], [x * 0.95, 0.45, 0.1], cream)]),
      steering(s, 0.98, 0.32),
    ]),
    engine: s.merge([s.box([1.0, 0.7, 0.25], [0, 1.15, -0.95], brown, [-0.15, 0, 0])]),
    flair: s.merge([
      s.tube(0.36, 0.36, 0.12, [0, 0.74, 2.2], cream), ...[-0.18, 0, 0.18].map((x) => s.box([0.05, 0.55, 0.06], [x, 0.74, 2.28], steel)),
      ...sides.flatMap((x) => [s.ball(0.2, [x * 0.55, 1.05, 1.85], cream), s.limb([x * 0.7, 0.65, 0.6], [x * 0.7, 0.65, -0.9], 0.06, gold)]),
      s.box([1.1, 0.35, 0.08], [0, 1.28, 0.62], 0xbde9ff, [-0.35, 0, 0]), s.limb([-0.55, 1.45, 0.56], [0.55, 1.45, 0.56], 0.035, gold),
    ]),
    driver: driver(detail, 'racer', cream, brown),
    anchors: { engine: [0, 1.15, -0.95], flair: [0, 1.0, 1.0], driver: [0, 0.62, -0.35] },
    wheels: axles({ geometry: tyre(s, 0.52, 0.34, cream), x: 1.18, radius: 0.52, z: 1.25 }, { geometry: tyre(s, 0.58, 0.4, cream), x: 1.2, radius: 0.58, z: -1.05 }),
  });
};

export const rocketDragster: KartBuilder = (detail) => {
  const s = shapes(detail), { steel, white, purple, pink } = COLOURS, { ink, sun, orange } = PALETTE, sides = [1, -1];
  return assemble({
    body: s.merge([
      s.limb([0, 0.62, 1.9], [0, 0.72, 0.7], 0.26, purple), s.box([1.0, 0.45, 1.9], [0, 0.66, -0.4], purple), s.box([0.9, 0.16, 3.8], [0, 0.38, 0.2], ink),
      steering(s, 0.96, 0.22),
    ]),
    engine: s.merge([
      s.box([0.75, 0.6, 0.8], [0, 1.05, -1.15], steel),
      ...sides.flatMap((x) => [0, 1, 2].map((i) => s.limb([x * 0.38, 1.1, -1.4 + i * 0.28], [x * 0.85, 1.55, -1.65 + i * 0.28], 0.09, steel))),
      s.ball(0.34, [0, 1.55, -1.1], sun, [1, 0.7, 1.2]),
      s.tube(0.1, 0.55, 0.8, [0, 0.85, -1.8], orange), s.tube(0.42, 0.42, 0.1, [0, 0.85, -2.2], ink),
    ]),
    flair: s.merge([
      s.box([1.5, 0.1, 0.45], [0, 0.42, 2.1], sun), s.cone([0, 0.62, 2.0], [0, 0.62, 2.5], 0.27, sun),
      ...bolts(s, 0.53, 0.68, -0.4, 0.95, white),
    ]),
    driver: driver(detail, 'racer', pink, purple),
    anchors: { engine: [0, 1.0, -1.5], flair: [0, 0.6, 1.0], driver: [0, 0.58, -0.45] },
    wheels: axles({ geometry: tyre(s, 0.34, 0.24, sun), x: 0.72, radius: 0.34, z: 1.65 }, { geometry: tyre(s, 0.82, 0.85, sun), x: 1.12, radius: 0.82, z: -0.9 }),
    glow: s.merge([s.ball(0.3, [0, 0.85, -2.24], 0xffa531, [1, 1, 1.2])]),
  });
};
