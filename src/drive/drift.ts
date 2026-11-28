import type { DriveInput } from './input';
import { STEP } from './time';

export type DriftState = {
  /** +1 drifting left, −1 right, 0 not drifting. */
  drift: -1 | 0 | 1;
  charge: number;
  /** −1..1, eased toward `drift`: how far the kart is into its slide. */
  lean: number;
  /** Seconds of boost left. */
  boost: number;
  /** The drift key must be released before it can start another drift. */
  latch: boolean;
  /** A boost has just been given: the speed jumps once. */
  kick: boolean;
};
export const NO_DRIFT: DriftState = { drift: 0, charge: 0, lean: 0, boost: 0, latch: false, kick: false };

/** Boost speeds (m/s): the top speed, and the speed it jumps to. */
export const BOOST_TOP = 56, BOOST_FLOOR = 47.6;
const START_SPEED = 14, KEEP_SPEED = 9;
const CHARGE_INTO = 1.4, CHARGE_OTHERWISE = 0.8, EASE = 0.2;

/** Seconds of boost earned by a drift charge. */
export const boostFor = (charge: number): 0 | 0.6 | 1.1 | 1.7 => (charge > 2.4 ? 1.7 : charge > 1.4 ? 1.1 : charge > 0.7 ? 0.6 : 0);

/** One fixed step of drifting and boost; `speed` is the kart's speed before the step. */
export function stepDrift(s: DriftState, input: DriveInput, speed: number, offRoad: boolean): DriftState {
  const held = !!input.drift, latch = s.latch && held;
  let { drift, charge, lean } = s;
  let boost = Math.max(s.boost - STEP, 0), kick = s.kick;
  if (!drift) {
    if (held && !latch && input.steer !== 0 && speed > START_SPEED) { drift = input.steer; charge = 0; }
  } else if (!held || speed < KEEP_SPEED) {
    // only letting go of the key pays out; a drift that dies for lack of speed gives nothing
    if (!held) {
      boost = Math.max(boost, boostFor(charge));
      kick ||= boostFor(charge) > 0;
    }
    drift = 0; charge = 0;
  }
  if (drift && !offRoad) charge += (input.steer === drift ? CHARGE_INTO : CHARGE_OTHERWISE) * STEP;
  lean = drift > lean ? Math.min(lean + STEP / EASE, drift) : Math.max(lean - STEP / EASE, drift);
  if (input.brake) boost = 0;
  return { drift, charge, lean, boost, latch, kick };
}
