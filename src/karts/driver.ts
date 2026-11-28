import type { BufferGeometry } from 'three';
import { PALETTE } from '../config';
import { paint, shapes } from './shapes';
import type { Detail } from './types';

const SKIN = 0xf2b48c, WHITE = 0xffffff, MOUTH = 0x8c3b2e, STEEL = 0x9aa3bd;
/** Where the hands reach, relative to the seat: the steering wheel goes here. */
export const HANDS = { y: 0.34, z: 0.72 };

/** The headgear: a crested helmet, a racing helmet with goggles, or a space cap with an antenna. */
export type DriverStyle = 'greek' | 'racer' | 'astro';

/** A driver with a face, headgear, arms and hands reaching `reach` forward. Origin at the seat. */
export function driver(detail: Detail, style: DriverStyle, suit: number, accent: number, reach = HANDS.z): BufferGeometry {
  const s = shapes(detail), head = 1.02, ink = PALETTE.ink;
  const sides = [1, -1];
  const parts = [
    s.ball(0.4, [0, 0.33, 0], suit, [1, 1.05, 0.78]),
    s.ball(0.38, [0, head, 0], SKIN),
    s.ball(0.055, [0, head - 0.07, 0.38], SKIN),
    s.box([0.17, 0.045, 0.05], [0, head - 0.18, 0.34], MOUTH),
    ...sides.flatMap((x) => [
      s.limb([x * 0.34, 0.5, 0], [x * 0.24, HANDS.y, reach - 0.1], 0.095, suit),
      s.ball(0.12, [x * 0.22, HANDS.y, reach], SKIN),
      s.ball(0.085, [x * 0.15, head + 0.03, 0.32], WHITE, [1, 1.15, 0.6]),
      s.ball(0.045, [x * 0.14, head + 0.03, 0.375], ink),
    ]),
  ];
  if (style === 'racer') {
    parts.push(
      s.cap(0.45, 0.47, [0, head + 0.02, -0.02], accent, -0.5),
      s.box([0.14, 0.1, 0.7], [0, head + 0.43, -0.05], WHITE),
      s.ring(0.39, 0.035, [0, head + 0.19, 0], ink, [Math.PI / 2 - 0.25, 0, 0]),
      ...sides.map((x) => s.ring(0.105, 0.03, [x * 0.14, head + 0.22, 0.37], ink)),
    );
  } else if (style === 'greek') {
    const crest = suit === 0xe5383b ? PALETTE.sun : 0xe5383b;
    parts.push(
      s.cap(0.43, 0.46, [0, head + 0.02, -0.02], accent, -0.45),
      s.box([0.07, 0.3, 0.08], [0, head + 0.12, 0.42], accent),
      ...sides.map((x) => s.box([0.12, 0.36, 0.28], [x * 0.37, head - 0.08, 0.08], accent)),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = -1.35 + i * 0.3;
        return s.box([0.13, 0.26, 0.17], [0, head + Math.cos(a) * 0.52, Math.sin(a) * 0.52], crest, [a, 0, 0]);
      }),
    );
  } else {
    parts.push(
      s.cap(0.43, 0.42, [0, head + 0.02, -0.02], accent, -0.65),
      paint(s.torus(0.4, 0.05, 16).rotateX(Math.PI / 2).translate(0, head - 0.34, 0), STEEL),
      ...sides.map((x) => s.ball(0.12, [x * 0.4, head, 0], STEEL, [0.7, 1, 1])),
      s.limb([0.2, head + 0.34, 0], [0.3, head + 0.66, -0.12], 0.025, STEEL),
      s.ball(0.07, [0.3, head + 0.68, -0.12], accent),
    );
  }
  return s.merge(parts);
}

/** The Bolt Racer's driver. */
export const racingDriver = (detail: Detail, suit: number, helmet: number): BufferGeometry => driver(detail, 'racer', suit, helmet);
