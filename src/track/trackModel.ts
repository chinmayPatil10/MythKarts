import { CatmullRomCurve3, Vector3 } from 'three';

export type TrackSample = {
  pos: Vector3;
  tangent: Vector3;
  /** Horizontal, unit, left of travel. */
  normal: Vector3;
  /** Distance along the loop from sample 0 (m). */
  dist: number;
};

export type TrackModel = {
  samples: TrackSample[];
  length: number;
  nearestIndex(x: number, z: number, guess?: number): number;
  /** Signed horizontal offset from sample `index` along its normal (+ = left). */
  lateral(x: number, z: number, index: number): number;
  pointAt(dist: number): Vector3;
  tangentAt(dist: number): Vector3;
};

const SEARCH_WINDOW = 40;

/** Closed centripetal Catmull-Rom through `points`, sampled every `spacing` metres. */
export function buildTrack(points: [number, number, number][], spacing = 2): TrackModel {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)), true, 'centripetal');
  const length = curve.getLength();
  const count = Math.max(8, Math.round(length / spacing));
  const step = length / count;
  const samples: TrackSample[] = [];
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const flat = Math.hypot(tangent.x, tangent.z) || 1;
    const normal = new Vector3(tangent.z / flat, 0, -tangent.x / flat);
    samples.push({ pos, tangent, normal, dist: i * step });
  }
  const n = samples.length;
  const wrap = (d: number) => ((d % length) + length) % length;

  const nearestIndex = (x: number, z: number, guess?: number) => {
    let best = 0, bd = Infinity;
    const check = (i: number) => {
      const p = samples[i].pos, dx = p.x - x, dz = p.z - z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    };
    if (guess === undefined) for (let i = 0; i < n; i++) check(i);
    else for (let o = -SEARCH_WINDOW; o <= SEARCH_WINDOW; o++) check((((guess + o) % n) + n) % n);
    return best;
  };

  return {
    samples,
    length,
    nearestIndex,
    lateral(x, z, index) {
      const s = samples[index];
      return (x - s.pos.x) * s.normal.x + (z - s.pos.z) * s.normal.z;
    },
    pointAt: (dist) => curve.getPointAt(wrap(dist) / length),
    tangentAt: (dist) => curve.getTangentAt(wrap(dist) / length).normalize(),
  };
}
