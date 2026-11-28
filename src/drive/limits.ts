import { bridgeSpan, type WaterModel } from '../terrain/water';
import type { TrackModel } from '../track/trackModel';

export const KART_HALF_WIDTH = 1.7;
/** Wall lines, in metres from the road centre. */
const OPEN = 23, RAILINGS = 10.8, ARCH_POSTS = 10.4;
/** Distance along the track over which the wall narrows and widens. */
const BRIDGE_TAPER = 40, ARCH_TAPER = 15;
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
    /** Wall line (m from the centre) at a sample. */
    line: (index: number): number => lines[index],
    /** How far the kart's centre may go. */
    limit: (index: number): number => lines[index] - KART_HALF_WIDTH,
  };
}
export type Limits = ReturnType<typeof createLimits>;
