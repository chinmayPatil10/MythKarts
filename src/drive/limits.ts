import { bridgeSpan, type WaterModel } from '../terrain/water';
import type { TrackModel, TrackSample } from '../track/trackModel';
import { STEP, type KartState } from './handling';

export const KART_HALF_WIDTH = 1.7;
/** Wall lines, in metres from the road centre. */
export const RAILINGS = 10.8;
const OPEN = 23, ARCH_POSTS = 10.4;
/** Distance along the track over which the wall narrows and widens. */
const BRIDGE_TAPER = 40, ARCH_TAPER = 40;
const DECK_OVERHANG = 3, ARCH_DEPTH = 1;

const smooth = (u: number) => u * u * (3 - 2 * u);

/** Where the walls are at every track sample; the same on both sides. */
export function createLimits(track: TrackModel, water: WaterModel) {
  const span = bridgeSpan(track, water), step = track.length / track.samples.length;
  const lines = track.samples.map((s, i) => {
    const narrowed = (to: number, away: number, taper: number) => to + (OPEN - to) * smooth(Math.min(away / taper, 1));
    const fromBridge = Math.max(span.start - DECK_OVERHANG - i, i - (span.end + DECK_OVERHANG), 0) * step;
    const fromArch = Math.max(Math.min(s.dist, track.length - s.dist) - ARCH_DEPTH, 0);
    return Math.min(narrowed(RAILINGS, fromBridge, BRIDGE_TAPER), narrowed(ARCH_POSTS, fromArch, ARCH_TAPER));
  });
  return {
    /** The samples where the walls are the bridge railings. */
    deck: { start: span.start - DECK_OVERHANG, end: span.end + DECK_OVERHANG },
    /** Wall line (m from the centre) at a sample. */
    line: (index: number): number => lines[index],
    /** How far the kart's centre may go. */
    limit: (index: number): number => lines[index] - KART_HALF_WIDTH,
    /** How fast the wall moves out (+) or in (−) per metre along the track at `index`. */
    slope: (index: number): number => (lines[(index + 1) % lines.length] - lines[(index - 1 + lines.length) % lines.length]) / (2 * step),
    /** The limit at a point near sample `index`, blended toward the next sample so it never steps. */
    limitAt(x: number, z: number, index: number): number {
      const s = track.samples[index], n = lines.length;
      const along = ((x - s.pos.x) * s.tangent.x + (z - s.pos.z) * s.tangent.z) / Math.hypot(s.tangent.x, s.tangent.z);
      const other = lines[(index + (along < 0 ? n - 1 : 1)) % n];
      return lines[index] + (other - lines[index]) * Math.min(Math.abs(along) / step, 1) - KART_HALF_WIDTH;
    },
  };
}
export type Limits = ReturnType<typeof createLimits>;

/** Share of the into-wall speed bounced back, and of the speed lost hitting straight on. */
const BOUNCE = 0.3, HEAD_ON_LOSS = 0.5;
/** How fast the heading turns along a wall while touching it (rad/s). */
const SLIDE_TURN = 2;
/**
 * Contact lasts until the kart is this far inside the limit, and, while it still heads for
 * the wall, until it is further than the second distance: a bounce is not a second hit.
 */
const CONTACT_MARGIN = 0.3, RELEASE_MARGIN = 0.8;

/**
 * Holds the kart inside `limit` metres of the centre line at `sample`: a small bounce, speed
 * lost once per hit by how head-on it was, and the heading eased round to slide along.
 * `slope` is how fast the wall moves out per metre along the track: a narrowing wall faces
 * the oncoming kart.
 */
export function resolveWall(
  s: KartState, sample: TrackSample, limit: number, wasTouching: boolean, slope = 0,
): { state: KartState; touching: boolean; hit: boolean } {
  const lateral = (s.x - sample.pos.x) * sample.normal.x + (s.z - sample.pos.z) * sample.normal.z;
  const over = Math.abs(lateral) - limit;
  if (!(over > 0 || (wasTouching && over > -CONTACT_MARGIN))) {
    const gear = Math.sign(s.speed || 1), side = Math.sign(lateral);
    const heading = (Math.sin(s.heading) * sample.normal.x + Math.cos(s.heading) * sample.normal.z) * side * gear;
    return { state: s, touching: wasTouching && heading > 0 && over > -RELEASE_MARGIN, hit: false };
  }

  const side = Math.sign(lateral), acrossX = sample.normal.x * side, acrossZ = sample.normal.z * side;
  const flat = Math.hypot(sample.tangent.x, sample.tangent.z), tx = sample.tangent.x / flat, tz = sample.tangent.z / flat;
  // the wall's own outward direction and the way along it, tilted where it widens or narrows
  const tilt = Math.hypot(1, slope);
  const outX = (acrossX - tx * slope) / tilt, outZ = (acrossZ - tz * slope) / tilt;
  const alongX = (tx + acrossX * slope) / tilt, alongZ = (tz + acrossZ * slope) / tilt;
  let { x, z, vx, vz, speed, heading } = s;
  if (over > 0) { x -= acrossX * over; z -= acrossZ * over; }
  const into = vx * outX + vz * outZ;
  const hit = !wasTouching && into > 0;
  if (into > 0) {
    if (hit) speed *= 1 - HEAD_ON_LOSS * (into / Math.hypot(vx, vz));
    vx -= outX * into * (1 + BOUNCE);
    vz -= outZ * into * (1 + BOUNCE);
  }

  // turn the way of travel (backwards when reversing) toward the nearer way along the wall
  const gear = Math.sign(speed || 1), travelX = Math.sin(heading) * gear, travelZ = Math.cos(heading) * gear;
  if (travelX * outX + travelZ * outZ > 0) {
    const way = travelX * alongX + travelZ * alongZ >= -1e-6 ? gear : -gear;
    const wanted = Math.atan2(alongX * way, alongZ * way);
    const turn = Math.atan2(Math.sin(wanted - heading), Math.cos(wanted - heading));
    heading += Math.max(-SLIDE_TURN * STEP, Math.min(SLIDE_TURN * STEP, turn));
  }
  return { state: { ...s, x, z, vx, vz, speed, heading }, touching: true, hit };
}
