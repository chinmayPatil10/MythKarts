import { BufferGeometry, Float32BufferAttribute } from 'three';
import { designById, type KartDesign } from './roster';
import type { Detail, KartModel } from './types';

export type Slot = 'wheels' | 'engine' | 'flair';
export const SLOTS: Slot[] = ['wheels', 'engine', 'flair'];
/** The part fitted in each slot; 'stock' is the body's own. */
export type Build = Record<Slot, string>;
export const STOCK: Build = { wheels: 'stock', engine: 'stock', flair: 'stock' };
export type Stats = { speed: number; accel: number; grip: number; boost: number };
export type Part = { id: string; slot: Slot; name: string; from: string; price: number; stats: Stats };

const part = (slot: Slot, id: string, name: string, from: string, price: number, speed: number, accel: number, grip: number, boost: number): Part =>
  ({ slot, id, name, from, price, stats: { speed, accel, grip, boost } });

/** Parts taken from the twelve karts, each trading one thing for another. Stats are changes: 0.02 is 2 % more. */
export const PARTS: Part[] = [
  part('wheels', 'slicks', 'Racing slicks', 'bolt', 150, 0.02, 0, -0.03, 0),
  part('wheels', 'monster', 'Monster wheels', 'hopper', 150, -0.02, 0, 0.04, 0),
  part('wheels', 'whitewall', 'Whitewalls', 'cherry', 150, 0, -0.03, 0.03, 0),
  part('wheels', 'drag', 'Drag wheels', 'rocket', 250, 0.03, -0.04, 0, 0),
  part('engine', 'pipes', 'Twin pipes', 'bolt', 150, 0, 0.04, 0, -0.04),
  part('engine', 'rocket', 'Rocket motor', 'rocket', 300, 0.03, 0, 0, -0.05),
  part('engine', 'jets', 'Jet nozzles', 'sled', 300, -0.02, 0, 0, 0.08),
  part('engine', 'orb', 'Sun orb', 'helios', 250, 0, -0.04, 0, 0.08),
  part('flair', 'wing', 'Rear wing', 'bolt', 100, -0.01, 0, 0.03, 0),
  part('flair', 'rollbars', 'Roll bars', 'hopper', 100, 0, 0.03, 0, -0.03),
  part('flair', 'horns', 'War horns', 'ares', 100, 0.01, 0, -0.02, 0),
  part('flair', 'pegasus', 'Pegasus emblem', 'pegasus', 200, 0, 0, -0.02, 0.04),
];
// the sun orb and war horns are the chariots' back ornament and front emblem

export const partById = (id: string): Part | undefined => PARTS.find((p) => p.id === id);

/** The build's parts for each slot, ignoring any that do not belong there. */
const fitted = (b: Build): Part[] => SLOTS.flatMap((slot) => PARTS.filter((p) => p.slot === slot && p.id === b[slot]));

export function statsFor(b: Build): Stats {
  const stats = { speed: 1, accel: 1, grip: 1, boost: 1 };
  for (const p of fitted(b)) for (const key of Object.keys(stats) as (keyof Stats)[]) stats[key] += p.stats[key];
  return stats;
}

export const encodeBuild = (b: Build): string => SLOTS.map((slot) => b[slot]).join('.');

export function parseBuild(text: string): Build {
  const ids = text.split('.'), build = { ...STOCK };
  SLOTS.forEach((slot, i) => { if (PARTS.some((p) => p.slot === slot && p.id === ids[i])) build[slot] = ids[i]; });
  return build;
}

/** A part's geometry made to merge with a body: with the leg-swing attribute exactly when the body has it. */
function suited(g: BufferGeometry, swinging: boolean): BufferGeometry {
  const copy = g.clone();
  if (!swinging) copy.deleteAttribute('swing');
  else if (!copy.getAttribute('swing')) copy.setAttribute('swing', new Float32BufferAttribute(new Float32Array(copy.getAttribute('position').count * 4), 4));
  return copy;
}

/** Where a chariot keeps each part: the sun orb rides at the back (engine), the horns at the front (flair). */
function compose(body: string, build: Build, detail: Detail): KartModel {
  const base = designById(body).build(detail), swinging = !!base.slots.body.getAttribute('swing');
  const model: KartModel = { ...base, slots: { ...base.slots }, wheels: base.wheels };
  for (const p of fitted(build)) {
    const donor = designById(p.from).build(detail);
    if (p.slot !== 'wheels') { model.slots[p.slot] = suited(donor.slots[p.slot], swinging); continue; }
    // the donor's wheels, each sized to the wheel it replaces
    model.wheels = base.wheels.map((wheel) => {
      const given = donor.wheels.find((w) => w.front === wheel.front) ?? donor.wheels[0];
      const size = wheel.radius / given.radius;
      return { ...wheel, geometry: given.geometry.clone().scale(size, size, size) };
    });
  }
  return model;
}

const made = new Map<string, KartDesign>();

/** The roster kart `body` with these parts. The same build always gives the same design. */
export function customDesign(body: string, build: Build): KartDesign {
  const base = designById(body), parts = fitted(build);
  if (!parts.length) return base;
  const clean = { ...STOCK };
  for (const p of parts) clean[p.slot] = p.id;
  const key = `${base.id}:${encodeBuild(clean)}`;
  let design = made.get(key);
  if (!design) made.set(key, (design = { ...base, build: (detail) => compose(base.id, clean, detail) }));
  return design;
}
