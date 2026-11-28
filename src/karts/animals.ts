import { type BufferGeometry, Float32BufferAttribute } from 'three';
import { PALETTE } from '../config';
import { COLOURS } from './parts';
import { paint, type Shapes } from './shapes';
import type { Vec3 } from './types';

export type Animal = { kind: 'horse' | 'bull'; coat: number; mane: number; hoof?: number; wings?: number; fin?: boolean };

/** How far a leg swings (radians). */
const STRIDE = 0.55;

/** Marks a part to swing round a sideways axle at (pivotY, pivotZ): per vertex amount, phase and pivot. */
function swinging(g: BufferGeometry, amount: number, phase: number, pivotY: number, pivotZ: number): void {
  const data = new Float32Array(g.getAttribute('position').count * 4);
  for (let i = 0; i < data.length; i += 4) data.set([amount, phase, pivotY, pivotZ], i);
  g.setAttribute('swing', new Float32BufferAttribute(data, 4));
}

/** A chunky toy horse or bull, `size` times the preview's, standing at (x, z). Every part carries a `swing`. */
export function animal(s: Shapes, a: Animal, x: number, z: number, phase: number, size: number): BufferGeometry[] {
  const bull = a.kind === 'bull', hoof = a.hoof ?? COLOURS.black, { white, cream, gold, red } = COLOURS, ink = PALETTE.ink;
  const sides = [1, -1];
  const body: BufferGeometry[] = [s.limb([0, 1.05, -0.5], [0, 1.08, 0.45], bull ? 0.46 : 0.36, a.coat)];
  const legs: { part: BufferGeometry; offset: number; z: number }[] = [];
  const hip = 0.92;
  const stance: Vec3[] = [[0.24, 0.45, 0], [-0.24, 0.45, Math.PI * 0.8], [0.24, -0.52, Math.PI], [-0.24, -0.52, Math.PI * 1.8]];
  for (const [dx, dz, offset] of stance) {
    for (const part of [s.limb([dx, hip, dz], [dx, 0.2, dz], bull ? 0.15 : 0.11, a.coat), s.drum(0.15, 0.17, 0.18, [dx, 0.12, dz], hoof)])
      legs.push({ part, offset, z: dz });
  }
  if (bull) {
    body.push(
      s.ball(0.46, [0, 1.36, 0.28], a.coat, [1, 0.8, 1]),
      s.limb([0, 1.2, 0.65], [0, 1.3, 0.95], 0.3, a.coat), s.ball(0.34, [0, 1.34, 1.12], a.coat, [1, 0.95, 1]),
      s.ball(0.22, [0, 1.2, 1.4], 0xe3b8a0, [1.2, 0.85, 0.9]),
      paint(s.torus(0.09, 0.025, 10).translate(0, 1.08, 1.57), gold),
      s.limb([0, 1.25, -0.9], [0, 0.7, -1.12], 0.05, a.coat), s.ball(0.12, [0, 0.62, -1.14], a.mane),
      ...sides.flatMap((side) => [
        s.limb([side * 0.25, 1.55, 1.1], [side * 0.55, 1.66, 1.12], 0.07, cream), s.cone([side * 0.52, 1.64, 1.12], [side * 0.66, 2.05, 1.2], 0.09, cream),
        s.ball(0.07, [side * 0.17, 1.45, 1.4], white), s.ball(0.04, [side * 0.17, 1.45, 1.47], ink), s.ball(0.05, [side * 0.09, 1.21, 1.6], ink),
      ]),
    );
  } else {
    body.push(
      s.limb([0, 1.2, 0.55], [0, 1.85, 0.9], 0.2, a.coat),
      s.limb([0, 1.95, 0.92], [0, 1.7, 1.3], 0.19, a.coat), s.ball(0.17, [0, 1.67, 1.36], a.coat, [1, 0.9, 1]),
      s.limb([0, 1.25, -0.85], [0, 0.75, -1.2], 0.15, a.mane),
      ...sides.flatMap((side) => [
        s.cone([side * 0.11, 2.05, 0.86], [side * 0.16, 2.35, 0.82], 0.08, a.coat),
        s.ball(0.065, [side * 0.17, 2.0, 1.08], white), s.ball(0.038, [side * 0.2, 2.0, 1.13], ink), s.ball(0.035, [side * 0.08, 1.7, 1.52], ink),
      ]),
      ...Array.from({ length: 5 }, (_, i) => s.ball(0.15, [0, 2.08 - i * 0.2, 0.74 - i * 0.12], a.mane, [0.65, 1, 1])),
      ...(a.fin ? Array.from({ length: 3 }, (_, i) => s.cone([0, 1.35, -0.4 + i * 0.35], [0, 1.78, -0.55 + i * 0.35], 0.1, a.mane)) : []),
    );
  }
  if (a.wings !== undefined) {
    for (const side of sides) for (let i = 0; i < 4; i++)
      body.push(s.limb([side * 0.3, 1.3, 0.15 - i * 0.12], [side * (1.15 - i * 0.1), 2.15 - i * 0.28, -0.35 - i * 0.28], 0.085, a.wings));
  }
  // collar
  body.push(paint(s.torus(bull ? 0.42 : 0.31, 0.06, 13).rotateX(bull ? 0.1 : -0.55).translate(0, bull ? 1.18 : 1.32, bull ? 0.62 : 0.6), red));

  const put = (g: BufferGeometry) => g.scale(size, size, size).translate(x, 0, z);
  for (const g of body) { put(g); swinging(g, 0, 0, 0, 0); }
  for (const leg of legs) { put(leg.part); swinging(leg.part, STRIDE, leg.offset + phase, hip * size, z + leg.z * size); }
  return [...body, ...legs.map((l) => l.part)];
}
