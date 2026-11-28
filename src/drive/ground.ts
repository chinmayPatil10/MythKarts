import { CURB_WIDTH, ROAD_HALF_WIDTH, WATER_LEVEL } from '../config';
import type { HeightField } from '../terrain/heightField';
import { bridgeSpan, type WaterModel } from '../terrain/water';
import type { TrackModel } from '../track/trackModel';
import type { KartState } from './handling';

const ROAD_LIFT = 0.02;
/** Distances from the centre line (m). */
const ROAD_EDGE = ROAD_HALF_WIDTH + CURB_WIDTH, DECK_EDGE = ROAD_EDGE + 0.4;
const EDGE_BLEND = 1, MAX_AWAY = 60, DECK_OVERHANG = 3;
/** Just past the deck edge, ground this far below the deck means the kart has fallen off. */
const FALL_ZONE = 3, FALL_DROP = 1.5;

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

  return {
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

    mustReturn(s: Surface): boolean {
      const overRiver = s.index >= span.start && s.index <= span.end;
      const past = Math.abs(s.lateral) - DECK_EDGE;
      const fellOff = overRiver && past > 0 && past < FALL_ZONE && track.samples[s.index].pos.y - s.y > FALL_DROP;
      return fellOff || s.y < WATER_LEVEL || s.away > MAX_AWAY;
    },

    /** On the centre line at sample `index`, stopped, facing forward. */
    returnPose(index: number): KartState {
      const s = track.samples[index];
      return { x: s.pos.x, z: s.pos.z, vx: 0, vz: 0, heading: Math.atan2(s.tangent.x, s.tangent.z), speed: 0, steer: 0 };
    },
  };
}
export type Ground = ReturnType<typeof createGround>;
