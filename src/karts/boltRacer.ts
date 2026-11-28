import type { BufferGeometry } from 'three';
import { PALETTE } from '../config';
import { HANDS, racingDriver } from './driver';
import { shapes, type Shapes } from './shapes';
import type { KartBuilder, Vec3, WheelSpec } from './types';

const STEEL = 0x9aa3bd, CREAM = 0xfff7e6, TYRE = 0x26262e, WHITE = 0xffffff;
const ANCHORS = { engine: [0, 0.95, -1.1], flair: [0, 1.0, -1.45], driver: [0, 0.6, -0.35] } satisfies Record<string, Vec3>;
const FRONT = { radius: 0.45, width: 0.48, x: 1.2, z: 1.2 };
const REAR = { radius: 0.68, width: 0.76, x: 1.34, z: -0.95 };

/** A chunky tyre on a sideways axle, centred on the axle. */
function tyre(s: Shapes, radius: number, width: number): BufferGeometry {
  const tread = radius * 0.28, side: Vec3 = [0, Math.PI / 2, 0];
  return s.merge([
    s.ring(radius - tread, tread, [0, 0, 0], TYRE, side).scale(width / (tread * 2), 1, 1),
    s.tube(radius * 0.52, radius * 0.52, width * 0.82, [0, 0, 0], PALETTE.sun).rotateY(Math.PI / 2),
    s.box([width * 0.92, radius * 0.8, radius * 0.16], [0, 0, 0], WHITE),
    s.box([width * 0.9, radius * 0.16, radius * 0.8], [0, 0, 0], WHITE),
    s.ball(radius * 0.18, [0, 0, 0], PALETTE.ink, [width / radius, 1, 1]),
  ]);
}

/** Lightning bolt on one side pod, drawn as [z, y] offsets from its centre. */
const BOLT: [number, number][] = [[-0.5, 0.05], [0.05, 0.28], [0, 0.06], [0.55, 0.12], [-0.05, -0.24], [0.02, -0.01]];

export const boltRacer: KartBuilder = (detail) => {
  const s = shapes(detail), sides = [1, -1];
  const { orange, sun, ink } = PALETTE;
  const bolt = BOLT.map(([z, y]) => [-0.1 + z * 1.15, 0.6 + y * 1.15] as [number, number]);

  const body = s.merge([
    s.profile([[-1.45, 0.42], [1.55, 0.38], [1.9, 0.52], [1.5, 0.72], [0.8, 0.88], [0.45, 0.9], [0.25, 0.66], [-0.6, 0.66], [-0.85, 1.05], [-1.4, 0.98]], 1.35, orange),
    ...sides.flatMap((x) => [
      s.box([0.55, 0.5, 1.7], [x * 0.86, 0.58, -0.1], orange),
      s.profile(bolt, 0.07, sun, x * 1.16),
      s.ball(0.16, [x * 0.45, 0.68, 1.68], CREAM),
    ]),
    s.box([2.3, 0.22, 0.45], [0, 0.36, 1.88], ink),
    s.box([0.26, 0.1, 0.9], [0, 0.86, 1.1], sun, [0.22, 0, 0]),
    s.box([1.5, 0.2, 2.8], [0, 0.3, 0], ink),
    s.ring(0.24, 0.055, [0, ANCHORS.driver[1] + HANDS.y - 0.01, ANCHORS.driver[2] + HANDS.z], ink, [-0.45, 0, 0]),
  ]);

  const engine = s.merge([
    s.box([0.95, 0.5, 0.55], [0, 0.95, -1.1], STEEL),
    ...sides.flatMap((x) => [
      s.tube(0.17, 0.23, 0.85, [x * 0.34, 0.95, -1.62], STEEL),
      s.tube(0.12, 0.12, 0.08, [x * 0.34, 0.95, -2.04], ink),
    ]),
  ]);

  const flair = s.merge([
    ...sides.flatMap((x) => [
      s.limb([x * 0.55, 1.0, -1.35], [x * 0.6, 1.72, -1.5], 0.07, ink),
      s.box([0.14, 0.5, 0.68], [x * 1.18, 1.76, -1.52], sun),
    ]),
    s.box([2.3, 0.16, 0.62], [0, 1.76, -1.52], ink, [-0.12, 0, 0]),
  ]);

  /** Moves geometry modelled in kart space so that it is measured from its anchor. */
  const fromAnchor = (g: BufferGeometry, [x, y, z]: Vec3) => g.translate(-x, -y, -z);
  const front = tyre(s, FRONT.radius, FRONT.width), rear = tyre(s, REAR.radius, REAR.width);
  const wheels: WheelSpec[] = [FRONT, REAR].flatMap((w) => sides.map((x) => ({
    position: [x * w.x, w.radius, w.z] as Vec3, radius: w.radius, front: w === FRONT, geometry: w === FRONT ? front : rear,
  })));

  return {
    slots: { body, engine: fromAnchor(engine, ANCHORS.engine), flair: fromAnchor(flair, ANCHORS.flair), driver: racingDriver(detail, orange, orange) },
    anchors: ANCHORS, wheels,
  };
};
