import type { Stats } from '../karts/custom';
import type { TrackModel } from '../track/trackModel';
import { ROAD_EDGE, type Ground } from './ground';
import { stepKart, type KartState } from './handling';
import type { DriveInput } from './input';
import { resolveWall, type Limits } from './limits';
import { onPad, PAD_BOOST, padSamples } from './pads';

/** A boost this close to a full pad boost was topped up by the same pad. */
const PAD_REFRESH = 0.05;

/** A kart and where it stands: its nearest track sample and whether it is against a wall. */
export type Footing = { state: KartState; index: number; touching: boolean };

/** One fixed step: handling (slower off the road), the walls, the boost pads, then the safety nets. */
export function createDriveStep(track: TrackModel, ground: Ground, limits: Limits) {
  const pads = padSamples(track);
  /** `pace` scales the kart's top speed; bots use it. */
  return (from: Footing, input: DriveInput, hill: number, pace = 1, stats?: Stats): Footing & { hit: boolean; returned: boolean } => {
    const before = ground.surface(from.state.x, from.state.z, from.index);
    const offRoad = !before.onBridge && Math.abs(before.lateral) > ROAD_EDGE;
    const grade = ground.grade(from.state.x, from.state.z, from.state.heading, before.index);
    const moved = stepKart(from.state, input, grade, hill, offRoad, pace, stats);
    let surface = ground.surface(moved.x, moved.z, before.index);
    const limit = limits.limitAt(moved.x, moved.z, surface.index);
    const wall = resolveWall(moved, track.samples[surface.index], limit, from.touching, limits.slope(surface.index));
    if (wall.state !== moved) surface = ground.surface(wall.state.x, wall.state.z, surface.index);
    if (ground.mustReturn(surface))
      return {
        state: { ...ground.returnPose(surface.index), stored: moved.stored },
        index: surface.index, touching: false, hit: false, returned: true,
      };
    let state = wall.state;
    // against a wall the drift is over, and its key has to be pressed again
    if (wall.touching) state = { ...state, drift: 0, charge: 0, latch: true };
    if (state.speed > 0 && onPad(pads, state.x, state.z)) {
      // reaching the pad jumps the speed; staying on it only keeps the boost topped up
      const reached = state.boost < PAD_BOOST - PAD_REFRESH;
      // the pad takes over: none of the stored boost is used on the step that reaches it
      const stored = state.burning || state.trailing ? Math.max(state.stored, from.state.stored) : state.stored;
      state = { ...state, boost: Math.max(state.boost, PAD_BOOST), kick: reached, stored, burning: false, trailing: false };
    }
    return { state, index: surface.index, touching: wall.touching, hit: wall.hit, returned: false };
  };
}
