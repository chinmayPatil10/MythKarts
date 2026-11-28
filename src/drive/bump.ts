import type { KartState } from './handling';

/** Every kart bumps as the same rounded shape: a line this far either side of its centre, this thick all round (m). */
const HALF_LINE = 1.2, RADIUS = 1.4;
/** Share of the closing speed that bounces back. */
const BOUNCE = 0.4;
const REACH = 2 * (HALF_LINE + RADIUS);

type Point = { x: number; z: number };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The closest pair of points on two karts' centre lines. */
function closest(a: KartState, b: KartState): [Point, Point] {
  const ax = Math.sin(a.heading), az = Math.cos(a.heading), bx = Math.sin(b.heading), bz = Math.cos(b.heading);
  const dx = a.x - b.x, dz = a.z - b.z, along = ax * bx + az * bz;
  const c = ax * dx + az * dz, f = bx * dx + bz * dz, spread = 1 - along * along;
  // parallel lines have many closest pairs: start from a's centre
  let s = spread > 1e-6 ? clamp((along * f - c) / spread, -HALF_LINE, HALF_LINE) : 0;
  const t = clamp(along * s + f, -HALF_LINE, HALF_LINE);
  s = clamp(along * t - c, -HALF_LINE, HALF_LINE);
  return [{ x: a.x + ax * s, z: a.z + az * s }, { x: b.x + bx * t, z: b.z + bz * t }];
}

/** Adds a change of velocity to a kart, and the part of it along the heading to its speed. */
const nudge = (k: KartState, dvx: number, dvz: number): Pick<KartState, 'vx' | 'vz' | 'speed'> => ({
  vx: k.vx + dvx, vz: k.vz + dvz, speed: k.speed + dvx * Math.sin(k.heading) + dvz * Math.cos(k.heading),
});

/** Pushes overlapping karts apart equally and trades their closing speed. Untouched karts are returned as they are. */
export function resolveBumps(karts: KartState[]): KartState[] {
  const out = [...karts];
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    const a = out[i], b = out[j];
    if (Math.abs(a.x - b.x) > REACH || Math.abs(a.z - b.z) > REACH) continue;
    const [p, q] = closest(a, b);
    let nx = q.x - p.x, nz = q.z - p.z;
    const apart = Math.hypot(nx, nz), overlap = 2 * RADIUS - apart;
    if (overlap <= 0) continue;
    if (apart > 1e-6) { nx /= apart; nz /= apart; }
    else { nx = Math.cos(a.heading); nz = -Math.sin(a.heading); } // one on top of the other: part sideways
    const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    const trade = closing > 0 ? ((1 + BOUNCE) / 2) * closing : 0;
    out[i] = { ...a, x: a.x - (nx * overlap) / 2, z: a.z - (nz * overlap) / 2, ...(trade ? nudge(a, -nx * trade, -nz * trade) : {}) };
    out[j] = { ...b, x: b.x + (nx * overlap) / 2, z: b.z + (nz * overlap) / 2, ...(trade ? nudge(b, nx * trade, nz * trade) : {}) };
  }
  return out;
}
