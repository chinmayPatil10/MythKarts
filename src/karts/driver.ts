import type { BufferGeometry } from 'three';
import { PALETTE } from '../config';
import { shapes } from './shapes';
import type { Detail } from './types';

const SKIN = 0xf2b48c, WHITE = 0xffffff, MOUTH = 0x8c3b2e;
/** Where the hands reach, relative to the seat: the steering wheel goes here. */
export const HANDS = { y: 0.34, z: 0.72 };

/** A racing driver with a face, helmet, goggles, arms and hands. Origin at the seat. */
export function racingDriver(detail: Detail, suit: number, helmet: number): BufferGeometry {
  const s = shapes(detail), head = 1.02, ink = PALETTE.ink;
  const sides = [1, -1];
  return s.merge([
    s.ball(0.4, [0, 0.33, 0], suit, [1, 1.05, 0.78]),
    s.ball(0.38, [0, head, 0], SKIN),
    s.ball(0.055, [0, head - 0.07, 0.38], SKIN),
    s.box([0.17, 0.045, 0.05], [0, head - 0.18, 0.34], MOUTH),
    s.cap(0.45, 0.47, [0, head + 0.02, -0.02], helmet, -0.5),
    s.box([0.14, 0.1, 0.7], [0, head + 0.43, -0.05], WHITE),
    s.ring(0.39, 0.035, [0, head + 0.19, 0], ink, [Math.PI / 2 - 0.25, 0, 0]),
    ...sides.flatMap((x) => [
      s.limb([x * 0.34, 0.5, 0], [x * 0.24, HANDS.y, HANDS.z - 0.1], 0.095, suit),
      s.ball(0.12, [x * 0.22, HANDS.y, HANDS.z], SKIN),
      s.ball(0.085, [x * 0.15, head + 0.03, 0.32], WHITE, [1, 1.15, 0.6]),
      s.ball(0.045, [x * 0.14, head + 0.03, 0.375], ink),
      s.ring(0.105, 0.03, [x * 0.14, head + 0.22, 0.37], ink),
    ]),
  ]);
}
