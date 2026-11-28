import type { BufferGeometry } from 'three';
import { PALETTE } from '../config';
import type { Shapes } from './shapes';
import type { KartModel, Vec3, WheelSpec } from './types';

export const COLOURS = {
  steel: 0x9aa3bd, cream: 0xfff7e6, black: 0x26262e, white: 0xffffff, gold: 0xffb703, red: 0xe5383b, blue: 0x3a86ff,
  cyan: 0x5ce1e6, green: 0x57c84d, purple: 0x8e5bd9, pink: 0xff5fa2, brown: 0x9a5b34, teal: 0x1fb5a8, sea: 0x2a6fdb,
};

/** A chunky tyre on a sideways axle, centred on the axle. */
export function tyre(s: Shapes, radius: number, width: number, hub: number): BufferGeometry {
  const tread = radius * 0.28, side: Vec3 = [0, Math.PI / 2, 0];
  return s.merge([
    s.ring(radius - tread, tread, [0, 0, 0], COLOURS.black, side).scale(width / (tread * 2), 1, 1),
    s.tube(radius * 0.52, radius * 0.52, width * 0.82, [0, 0, 0], hub).rotateY(Math.PI / 2),
    s.box([width * 0.92, radius * 0.8, radius * 0.16], [0, 0, 0], COLOURS.white),
    s.box([width * 0.9, radius * 0.16, radius * 0.8], [0, 0, 0], COLOURS.white),
    s.ball(radius * 0.18, [0, 0, 0], PALETTE.ink, [width / radius, 1, 1]),
  ]);
}

type Axle = { geometry: BufferGeometry; x: number; radius: number; z: number };
/** Four wheels: the front pair then the back pair. */
export const axles = (front: Axle, rear: Axle): WheelSpec[] =>
  [front, rear].flatMap((a) => [1, -1].map((side) => (
    { position: [side * a.x, a.radius, a.z] as Vec3, radius: a.radius, front: a === front, geometry: a.geometry }
  )));

/** A lightning bolt on each side, `x` out from the middle. */
export function bolts(s: Shapes, x: number, y: number, z: number, size: number, colour: number): BufferGeometry[] {
  const outline: [number, number][] = [[-0.5, 0.05], [0.05, 0.28], [0, 0.06], [0.55, 0.12], [-0.05, -0.24], [0.02, -0.01]];
  const points = outline.map(([pz, py]) => [z + pz * size, y + py * size] as [number, number]);
  return [1, -1].map((side) => s.profile(points, 0.07, colour, side * x));
}

/** A model from parts all built around the kart origin, except the driver, who is built at the seat. */
export function assemble(spec: Omit<KartModel, 'slots'> & Record<'body' | 'engine' | 'flair' | 'driver', BufferGeometry>): KartModel {
  const { body, engine, flair, driver, ...rest } = spec;
  const fromAnchor = (g: BufferGeometry, [x, y, z]: Vec3) => g.translate(-x, -y, -z);
  return {
    ...rest,
    slots: { body, engine: fromAnchor(engine, rest.anchors.engine), flair: fromAnchor(flair, rest.anchors.flair), driver },
  };
}
