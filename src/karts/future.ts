import type { BufferGeometry } from 'three';
import { PALETTE } from '../config';
import { driver } from './driver';
import { assemble, COLOURS } from './parts';
import { paint, shapes, type Shapes } from './shapes';
import type { Detail, KartBuilder, Vec3 } from './types';

const GLASS = 0xbfeaff;

const canopy = (s: Shapes, r: number, y: number, z: number, long: number) =>
  paint(s.cap(r, 0.55, [0, 0, 0], GLASS).scale(1, 1.15, long).translate(0, y, z), GLASS);
const rim = (s: Shapes, r: number, y: number, z: number, long: number, colour: number) =>
  paint(s.torus(r, 0.09, 18).rotateX(Math.PI / 2).scale(1, 1, long).translate(0, y, z), colour);
const halo = (s: Shapes, r: number, thickness: number, x: number, y: number, z: number, colour: number) =>
  paint(s.torus(r, thickness, 26).rotateX(Math.PI / 2).translate(x, y, z), colour);

type Craft = {
  body: BufferGeometry[]; engine: BufferGeometry[]; flair: BufferGeometry[]; glow: BufferGeometry[]; glass: BufferGeometry[];
  pool: number; driver: [number, number]; seat: Vec3; reach: number;
  /** Squeezes the craft from front to back to fit the shared kart size. */
  squeeze?: number;
};

const hovering = (design: (s: Shapes) => Craft): KartBuilder => (detail: Detail) => {
  const s = shapes(detail), craft = design(s), k = craft.squeeze ?? 1;
  const merged = (parts: BufferGeometry[]) => s.merge(parts).scale(1, 1, k);
  const [suit, accent] = craft.driver, [x, y, z] = craft.seat;
  return assemble({
    body: merged(craft.body), engine: merged(craft.engine), flair: merged(craft.flair),
    driver: driver(detail, 'astro', suit, accent, craft.reach),
    anchors: { engine: [0, 1.0, -1.7 * k], flair: [0, 1.2, 0], driver: [x, y, z * k] },
    wheels: [], glow: merged(craft.glow), glass: merged(craft.glass), hover: craft.pool,
  });
};

const { steel, white, blue, cyan, pink, teal, green, black } = COLOURS, { ink, orange, sun } = PALETTE;
const SIDES = [1, -1];

export const hoverPod = hovering((s) => {
  const pads: [number, number][] = [[0.98, 1.15], [-0.98, 1.15], [1.1, -1.15], [-1.1, -1.15]];
  return {
    body: [
      s.ball(1, [0, 0.95, 0.25], blue, [1.12, 0.4, 2.5]), s.ball(1, [0, 0.8, 0.2], ink, [1.18, 0.2, 2.3]), s.ball(1, [0, 1.0, 1.2], white, [0.28, 0.32, 1.4]),
      rim(s, 0.72, 1.27, -0.2, 1.25, steel), ...pads.map(([x, z]) => s.drum(0.46, 0.33, 0.26, [x, 0.6, z], steel)),
    ],
    engine: SIDES.map((x) => s.tube(0.3, 0.42, 0.95, [x * 0.55, 1.0, -2.0], steel)),
    flair: [
      ...SIDES.flatMap((x) => [s.box([1.1, 0.1, 0.55], [x * 1.36, 0.95, -0.75], white, [0, 0, x * 0.2]), s.ball(0.15, [x * 1.74, 1.07, -0.75], orange)]),
      s.profile([[-2.1, 1.1], [-1.15, 1.1], [-1.9, 2.3], [-2.35, 2.3]], 0.18, blue),
    ],
    glow: [
      ...pads.flatMap(([x, z]) => [halo(s, 0.33, 0.085, x, 0.43, z, cyan), halo(s, 0.21, 0.045, x, 0.24, z, cyan)]),
      ...SIDES.map((x) => s.ball(0.24, [x * 0.55, 1.0, -2.5], cyan, [1, 1, 1.6])),
    ],
    glass: [canopy(s, 0.76, 1.3, -0.2, 1.25)],
    pool: cyan, driver: [white, blue], seat: [0, 0.78, -0.3], reach: 0.62, squeeze: 0.88,
  };
});

export const neonDart = hovering((s) => ({
  body: [
    s.profile([[-1.9, 0.8], [2.5, 0.72], [2.3, 0.98], [0.9, 1.22], [-1.0, 1.28], [-1.9, 1.55]], 1.5, 0x3a3357),
    ...SIDES.map((x) => s.profile([[-2.0, 0.62], [1.5, 0.62], [0.8, 0.95], [-1.9, 1.15]], 0.5, 0x6a55a8, x * 1.1)),
    rim(s, 0.66, 1.32, -0.3, 1.3, pink),
  ],
  engine: SIDES.map((x) => s.tube(0.2, 0.26, 0.3, [x * 0.5, 1.05, -1.9], black)),
  flair: [
    ...SIDES.flatMap((x) => [
      s.limb([x * 1.4, 0.82, 1.1], [x * 1.4, 0.95, -1.7], 0.05, pink),
      s.profile([[-2.2, 1.2], [-1.35, 1.2], [-2.05, 2.0], [-2.4, 2.0]], 0.12, pink, x * 0.75),
    ]),
    s.limb([0, 1.18, 1.6], [0, 0.95, 2.45], 0.05, pink),
  ],
  glow: SIDES.flatMap((x) => [
    s.box([0.12, 0.08, 3.2], [x * 1.1, 0.5, -0.2], pink), s.ball(0.22, [x * 0.5, 1.05, -2.05], pink, [1, 0.7, 1.6]), s.box([0.34, 0.08, 0.1], [x * 0.45, 0.9, 2.5], cyan),
  ]),
  glass: [canopy(s, 0.7, 1.34, -0.3, 1.35)],
  pool: pink, driver: [black, pink], seat: [0, 0.82, -0.4], reach: 0.62,
}));

export const orbitSaucer = hovering((s) => ({
  body: [
    s.ball(0.95, [0, 1.05, 0], white, [1, 0.62, 1.15]), s.ball(0.9, [0, 0.82, 0], orange, [1.08, 0.3, 1.22]),
    halo(s, 1.5, 0.17, 0, 0.9, 0, orange),
    ...[0, 1, 2, 3].map((i) => {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      return s.limb([Math.sin(a) * 0.8, 0.88, Math.cos(a) * 0.8], [Math.sin(a) * 1.45, 0.9, Math.cos(a) * 1.45], 0.11, steel);
    }),
    rim(s, 0.66, 1.45, 0, 1, steel),
  ],
  engine: [s.tube(0.2, 0.3, 0.5, [0, 0.92, -1.72], steel)],
  flair: [s.ball(0.25, [0, 0.9, 1.7], sun)],
  glow: [halo(s, 1.5, 0.07, 0, 0.66, 0, sun), halo(s, 0.7, 0.1, 0, 0.45, 0, sun), s.ball(0.2, [0, 0.92, -2.0], sun, [1, 1, 1.5])],
  glass: [canopy(s, 0.7, 1.47, 0, 1)],
  pool: sun, driver: [orange, white], seat: [0, 0.95, -0.05], reach: 0.55,
}));

export const twinJetSled = hovering((s) => ({
  body: [
    s.ball(1, [0, 1.02, -0.25], white, [0.68, 0.42, 1.35]), rim(s, 0.58, 1.35, -0.3, 1.25, teal),
    ...SIDES.flatMap((x) => [
      s.limb([x * 1.15, 0.75, -1.5], [x * 1.15, 0.75, 1.6], 0.36, teal),
      s.limb([x * 0.5, 0.95, 0.3], [x * 0.95, 0.8, 0.3], 0.13, steel), s.limb([x * 0.5, 0.95, -0.9], [x * 0.95, 0.8, -0.9], 0.13, steel),
    ]),
  ],
  engine: SIDES.map((x) => s.tube(0.24, 0.34, 0.6, [x * 1.15, 0.75, -2.1], steel)),
  flair: [
    s.box([2.1, 0.12, 0.45], [0, 1.0, -1.65], teal),
    ...SIDES.flatMap((x) => [
      s.cone([x * 1.15, 0.75, 1.85], [x * 1.15, 0.75, 2.8], 0.35, white),
      paint(s.torus(0.38, 0.07, 14).translate(x * 1.15, 0.75, 0.8), white),
      s.profile([[-1.6, 1.0], [-0.9, 1.0], [-1.5, 1.75], [-1.85, 1.75]], 0.12, white, x * 1.15),
    ]),
  ],
  glow: SIDES.flatMap((x) => [s.limb([x * 1.15, 0.37, -1.3], [x * 1.15, 0.37, 1.4], 0.07, green), s.ball(0.2, [x * 1.15, 0.75, -2.45], green, [1, 1, 1.7])]),
  glass: [canopy(s, 0.62, 1.37, -0.3, 1.3)],
  pool: green, driver: [teal, white], seat: [0, 0.85, -0.4], reach: 0.6, squeeze: 0.88,
}));
