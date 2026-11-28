import { type BufferGeometry, Float32BufferAttribute } from 'three';
import { PALETTE } from '../config';
import { animal, type Animal } from './animals';
import { driver } from './driver';
import { assemble, COLOURS } from './parts';
import { paint, shapes, type Shapes } from './shapes';
import type { KartBuilder, Vec3 } from './types';

type ChariotLook = {
  hull: number; trim: number; floor: number; emblem: 'sun' | 'bolt' | 'wave' | 'spikes'; animals: Animal;
  suit: number; helmet: number; back: 'orb' | 'banner' | 'wings' | 'shell';
};

/** Where the animals stand, how large, and how far apart (the preview's were longer than the shared kart size). */
const AHEAD = 2.0, SIZE = 0.85, APART = 0.72;
/** The chariot is drawn about its axle, then moved back so the whole team is centred. */
const SHIFT = -0.84;
const WHEEL = { radius: 0.82, x: 1.28, z: -0.45 };

function spokedWheel(s: Shapes, radius: number, rim: number, spoke: number): BufferGeometry {
  return s.merge([
    paint(s.torus(radius - 0.11, 0.11, 16).rotateY(Math.PI / 2), rim),
    paint(s.torus(radius - 0.23, 0.05, 16).rotateY(Math.PI / 2), spoke),
    s.tube(radius * 0.2, radius * 0.2, 0.36, [0, 0, 0], COLOURS.gold).rotateY(Math.PI / 2),
    s.cone([0.18, 0, 0], [0.45, 0, 0], 0.09, COLOURS.gold), s.cone([-0.18, 0, 0], [-0.45, 0, 0], 0.09, COLOURS.gold),
    ...Array.from({ length: 4 }, (_, i) => s.box([0.1, (radius - 0.2) * 2, 0.1], [0, 0, 0], spoke, [(i * Math.PI) / 4, 0, 0])),
  ]);
}

/** Parts that stay still beside swinging ones need the same attribute, set to nothing. */
function still(g: BufferGeometry): BufferGeometry {
  if (!g.getAttribute('swing')) g.setAttribute('swing', new Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 4), 4));
  return g;
}

function emblem(s: Shapes, kind: ChariotLook['emblem']): BufferGeometry[] {
  const front = 1.26, { gold, white, steel } = COLOURS, sun = PALETTE.sun;
  if (kind === 'sun') return [
    s.tube(0.28, 0.28, 0.12, [0, 1.03, front], sun),
    ...Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return s.cone([Math.sin(a) * 0.27, 1.03 + Math.cos(a) * 0.27, front + 0.03], [Math.sin(a) * 0.55, 1.03 + Math.cos(a) * 0.55, front + 0.03], 0.075, sun);
    }),
  ];
  if (kind === 'bolt') {
    const points = [[-0.3, 0.05], [0.1, 0.5], [0.02, 0.1], [0.3, 0.1], [-0.12, -0.45], [-0.02, -0.03]]
      .map(([x, y]) => [x, y + 1.02] as [number, number]);
    return [s.profile(points, 0.1, gold).rotateY(-Math.PI / 2).translate(0, 0, front)];
  }
  if (kind === 'wave') return [0, 1, 2].map((i) =>
    paint(s.torus(0.22, 0.06, 10, Math.PI * 1.2).translate((i - 1) * 0.38, 0.9 + (i === 1 ? 0.22 : 0), front - (i === 1 ? 0 : 0.07)), white));
  return [-2, -1, 0, 1, 2].map((i) => {
    const a = i * 0.42;
    return s.cone([Math.sin(a), 1.05, 0.5 + Math.cos(a) * 0.75], [Math.sin(a) * 1.55, 1.05, 0.5 + Math.cos(a) * 1.25], 0.12, steel);
  });
}

/** What rides on the back of the chariot, and the parts of it that glow. */
function rear(s: Shapes, look: ChariotLook): { solid: BufferGeometry[]; glow: BufferGeometry[] } {
  const { gold, brown, cream, white, teal, cyan } = COLOURS, sides = [1, -1];
  if (look.back === 'orb') return { solid: [s.drum(0.4, 0.24, 0.45, [0, 0.95, -1.28], gold)], glow: [s.ball(0.33, [0, 1.36, -1.28], PALETTE.sun)] };
  if (look.back === 'banner') return {
    solid: sides.flatMap((x) => [
      s.limb([x * 0.75, 0.6, -1.15], [x * 0.75, 2.7, -1.3], 0.05, brown),
      s.box([0.5, 0.75, 0.07], [x * 0.75, 2.25, -1.34], look.suit),
      s.cone([x * 0.75, 2.7, -1.3], [x * 0.75, 3.05, -1.32], 0.09, gold),
    ]), glow: [],
  };
  if (look.back === 'wings') return {
    solid: sides.flatMap((x) => Array.from({ length: 5 }, (_, i) =>
      s.limb([x * 0.85, 0.85, -0.9], [x * (1.75 - i * 0.12), 2.2 - i * 0.3, -1.2 - i * 0.08], 0.1, i % 2 ? cream : white))),
    glow: [],
  };
  return {
    solid: [-3, -2, -1, 0, 1, 2, 3].map((i) => s.limb([0, 0.7, -1.15], [i * 0.28, 2.0 - Math.abs(i) * 0.14, -1.45], 0.13, i % 2 ? teal : cream)),
    glow: [s.ball(0.2, [0, 0.85, -1.38], cyan)],
  };
}

function chariot(look: ChariotLook): KartBuilder {
  return (detail) => {
    const s = shapes(detail), { hull, trim, floor } = look, { gold, brown, cream } = COLOURS, sides = [1, -1];
    const arc = (r: number, thickness: number, y: number, colour: number) =>
      paint(s.torus(r, thickness, 18, Math.PI).rotateX(Math.PI / 2).scale(1, 1, 0.75).translate(0, y, 0.5), colour);
    const wall = (r: number, inside: boolean, colour: number) =>
      paint(s.halfWall(r, r * 1.05, 0.95, inside).scale(1, 1, 0.75).translate(0, 1.0, 0.5), colour);
    const moved = (g: BufferGeometry) => still(g).translate(0, 0, SHIFT);
    /** Animals swing round pivots stored in the geometry, so those move with it. */
    const team = [1, -1].flatMap((side, i) => animal(s, look.animals, side * APART, AHEAD, i * 1.2, SIZE)).map((g) => {
      const swing = g.getAttribute('swing');
      for (let v = 0; v < swing.count; v++) if (swing.getX(v) > 0) swing.setW(v, swing.getW(v) + SHIFT);
      return g.translate(0, 0, SHIFT);
    });
    const body = s.merge([
      ...[
        wall(1.0, false, hull), wall(0.95, true, cream), arc(1.0, 0.1, 1.5, trim), arc(1.05, 0.08, 0.56, trim),
        s.box([2.1, 0.22, 2.1], [0, 0.5, -0.2], floor),
        // pole, yoke and reins out to the two animals
        s.limb([0, 0.55, 1.2], [0, 0.95, 2.5], 0.09, brown), s.limb([-APART, 1.0, 2.6], [APART, 1.0, 2.6], 0.07, brown),
        ...sides.flatMap((x) => [
          s.ball(0.12, [x * 1.0, 1.5, 0.5], gold),
          s.limb([x * 0.22, 1.0, 0.65], [x * 0.62, 1.42, 2.75], 0.022, brown),
          s.profile([[-1.2, 0.55], [0.55, 0.55], [0.55, 1.5], [0.1, 1.45], [-0.45, 1.0], [-1.15, 0.9]], 0.16, hull, x * 0.98),
          s.limb([x * 0.98, 1.5, 0.5], [x * 0.98, 0.95, -1.1], 0.07, trim),
        ]),
      ].map(moved),
      ...team,
    ]);
    const back = rear(s, look);
    const wheel = spokedWheel(s, WHEEL.radius, trim === gold ? brown : trim, cream);
    const seat: Vec3 = [0, 0.62, -0.1 + SHIFT];
    return assemble({
      body,
      engine: s.merge(back.solid.map(moved)),
      flair: s.merge(emblem(s, look.emblem).map(moved)),
      driver: still(driver(detail, 'greek', look.suit, look.helmet, 0.75)),
      anchors: { engine: [0, 0.9, -1.25 + SHIFT], flair: [0, 1.03, 1.26 + SHIFT], driver: seat },
      wheels: [1, -1].map((x) => ({ position: [x * WHEEL.x, WHEEL.radius, WHEEL.z + SHIFT] as Vec3, radius: WHEEL.radius, front: false, geometry: wheel })),
      glow: back.glow.length ? s.merge(back.glow.map((g) => g.translate(0, 0, SHIFT))) : undefined,
    });
  };
}

const { gold, red, cream, steel, black, white, purple, sea, teal } = COLOURS;

export const heliosChariot = chariot({ hull: gold, trim: red, floor: cream, emblem: 'sun', suit: cream, helmet: gold, back: 'orb', animals: { kind: 'horse', coat: 0xf4d9a6, mane: PALETTE.orange } });
export const aresBullChariot = chariot({ hull: 0x9c2230, trim: steel, floor: 0x5b4a52, emblem: 'spikes', suit: black, helmet: steel, back: 'banner', animals: { kind: 'bull', coat: 0x6a4a42, mane: black } });
export const pegasusChariot = chariot({ hull: 0xf4f6ff, trim: gold, floor: 0xcfe0ff, emblem: 'bolt', suit: purple, helmet: gold, back: 'wings', animals: { kind: 'horse', coat: white, mane: 0xbcd4ff, hoof: gold, wings: 0xe8f0ff } });
export const poseidonTide = chariot({ hull: sea, trim: teal, floor: cream, emblem: 'wave', suit: teal, helmet: 0x9fe8e0, back: 'shell', animals: { kind: 'horse', coat: 0x4fb8d8, mane: 0xd8fff8, hoof: sea, fin: true } });
