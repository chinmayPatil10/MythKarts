import { CURB_WIDTH, ROAD_HALF_WIDTH, WATER_LEVEL } from '../config';
import type { HeightField } from '../terrain/heightField';
import { bridgeSpan, type WaterModel } from '../terrain/water';
import type { TrackModel } from '../track/trackModel';
import type { KartState } from './handling';

const ROAD_LIFT = 0.02;
/** Distances from the centre line (m). */
const ROAD_EDGE = ROAD_HALF_WIDTH + CURB_WIDTH, DECK_EDGE = ROAD_EDGE + 0.4;
const EDGE_BLEND = 1, MAX_AWAY = 60, DECK_OVERHANG = 3;
/** A bigger height jump than this across the deck edge puts the kart back. */
const DECK_JUMP = 0.5;
const GRADE_REACH = 2, MAX_GRADE_SEEN = 0.5;
/** A probe further than this from the ground under the kart on the bridge is over the edge. */
export const MAX_PROBE_DROP = 1.2;

export type Surface = {
  y: number;
  /** Nearest track sample. */
  index: number;
  lateral: number;
  /** Distance from that sample (m). */
  away: number;
  onBridge: boolean;
};

/** What the kart drives on: road, bridge deck or terrain, and when it must be put back. */
export function createGround(track: TrackModel, heights: HeightField, water: WaterModel) {
  const span = bridgeSpan(track, water);

  const onDeck = (s: Surface) => s.onBridge && Math.abs(s.lateral) <= DECK_EDGE;
  const ground = {
    surface(x: number, z: number, guess?: number): Surface {
      const index = track.nearestIndex(x, z, guess), s = track.samples[index];
      const lateral = track.lateral(x, z, index), out = Math.abs(lateral);
      const onBridge = index >= span.start - DECK_OVERHANG && index <= span.end + DECK_OVERHANG;
      const flat = Math.hypot(s.tangent.x, s.tangent.z);
      const along = ((x - s.pos.x) * s.tangent.x + (z - s.pos.z) * s.tangent.z) / flat;
      const road = s.pos.y + (along * s.tangent.y) / flat + ROAD_LIFT;
      const edge = onBridge ? DECK_EDGE : ROAD_EDGE;
      let y = road;
      if (out > edge) {
        const terrain = heights.heightAt(x, z);
        const blend = onBridge ? 1 : Math.min((out - edge) / EDGE_BLEND, 1); // a deck edge is a drop
        y = road + (terrain - road) * blend;
      }
      return { y, index, lateral, away: Math.hypot(x - s.pos.x, z - s.pos.z), onBridge };
    },

    /** Rise per metre in the direction `heading`, from 2 m behind to 2 m ahead, within ±0.5. */
    grade(x: number, z: number, heading: number, guess?: number): number {
      const fx = Math.sin(heading) * GRADE_REACH, fz = Math.cos(heading) * GRADE_REACH;
      const here = ground.surface(x, z, guess);
      const ahead = ground.surface(x + fx, z + fz, here.index).y, behind = ground.surface(x - fx, z - fz, here.index).y;
      // beside the deck is a drop, not a hill
      if (here.onBridge && (Math.abs(ahead - here.y) > MAX_PROBE_DROP || Math.abs(behind - here.y) > MAX_PROBE_DROP)) return 0;
      return Math.min(MAX_GRADE_SEEN, Math.max(-MAX_GRADE_SEEN, (ahead - behind) / (GRADE_REACH * 2)));
    },

    /**
     * `previous` is where the kart was a step ago: falling off the deck, or popping up
     * onto it from lower ground, needs to know which side it came from.
     */
    mustReturn(s: Surface, previous?: Surface): boolean {
      if (previous?.onBridge && s.onBridge && onDeck(previous) !== onDeck(s)) {
        const [deck, beside] = onDeck(s) ? [s, previous] : [previous, s];
        if (deck.y - beside.y > DECK_JUMP) return true;
      }
      return s.y < WATER_LEVEL || s.away > MAX_AWAY;
    },

    /** On the centre line at sample `index`, stopped, facing forward. */
    returnPose(index: number): KartState {
      const s = track.samples[index];
      return { x: s.pos.x, z: s.pos.z, vx: 0, vz: 0, heading: Math.atan2(s.tangent.x, s.tangent.z), speed: 0, steer: 0 };
    },
  };
  return ground;
}
export type Ground = ReturnType<typeof createGround>;
