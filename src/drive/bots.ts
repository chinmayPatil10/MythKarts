import type { TrackModel } from '../track/trackModel';
import type { KartState } from './handling';
import type { DriveInput } from './input';

/** A bot ahead of the player eases off by up to this share, and one behind pushes by up to this much. */
const EASE_OFF = 0.08, PUSH = 0.03;
/** The lead or gap at which it bends fully (m). */
const FULL_GAP = 150;
/** A turn sharper than this (radians), taken faster than this, is taken off the gas. */
const SHARP = 0.45, SHARP_SPEED = 28;
const LOOK = 12, LOOK_PER_SPEED = 0.3, DEAD_ZONE = 0.03;

/** The top-speed factor for a bot of this `skill`, `gap` metres ahead of the player (negative = behind). */
export function botPace(gap: number, skill: number): number {
  const bend = Math.min(1, Math.abs(gap) / FULL_GAP);
  return skill * (gap > 0 ? 1 - EASE_OFF * bend : 1 + PUSH * bend);
}

/** The keys a bot holds: steer for a point ahead, `lane` metres left of the centre. */
export function botInput(track: TrackModel, state: KartState, index: number, lane: number): DriveInput {
  const spacing = track.length / track.samples.length;
  const ahead = Math.round((LOOK + Math.abs(state.speed) * LOOK_PER_SPEED) / spacing);
  const aim = track.samples[(index + ahead) % track.samples.length];
  const want = Math.atan2(aim.pos.x + aim.normal.x * lane - state.x, aim.pos.z + aim.normal.z * lane - state.z);
  const off = Math.atan2(Math.sin(want - state.heading), Math.cos(want - state.heading));
  const sharp = Math.abs(off) > SHARP && state.speed > SHARP_SPEED;
  return { throttle: !sharp, brake: false, steer: off > DEAD_ZONE ? 1 : off < -DEAD_ZONE ? -1 : 0 };
}
