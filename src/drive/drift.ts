import type { DriveInput } from './input';
import { STEP } from './time';

export type DriftState = {
  /** +1 drifting left, −1 right, 0 not drifting. */
  drift: -1 | 0 | 1;
  charge: number;
  /** −1..1, eased toward `drift`: how far the kart is into its slide. */
  lean: number;
  /** Seconds left of a boost pad's boost. */
  boost: number;
  /** Seconds of boost earned by drifting and not yet spent. */
  stored: number;
  /** `Shift` is spending stored boost. */
  burning: boolean;
  /** `Shift` was let go and the kart may still be faster than normal from it. */
  trailing: boolean;
  /** The drift key must be released before it can start another drift. */
  latch: boolean;
  /** A pad boost has just been given: the speed jumps once. */
  kick: boolean;
};
export const NO_DRIFT: DriftState = { drift: 0, charge: 0, lean: 0, boost: 0, stored: 0, burning: false, trailing: false, latch: false, kick: false };
/** The most boost that can be stored (s): two of the longest drifts. */
export const BOOST_CAPACITY = 3.4;

/** Boost speeds (m/s): the top speed, and the speed it jumps to. */
export const BOOST_TOP = 56, BOOST_FLOOR = 47.6;
const START_SPEED = 14, KEEP_SPEED = 9;
const CHARGE_INTO = 1.4, CHARGE_OTHERWISE = 0.8, EASE = 0.2;

/** A pad's boost or stored boost is pushing the kart. */
export const isBoosting = (s: Pick<DriftState, 'boost' | 'burning'>): boolean => s.boost > 0 || s.burning;

/** One step's worth less stored boost, ending at exactly zero. */
const spend = (stored: number): number => (stored - STEP > 1e-9 ? stored - STEP : 0);

/**
 * Letting go is not free, or tapping would beat holding: while the kart is still faster than
 * `normal` (its top speed without a boost) from stored boost, the bar keeps draining.
 * Braking pauses that; a pad's boost takes it over.
 */
export function settleBoost(s: DriftState, braking: boolean, speed: number, normal: number): DriftState {
  if (s.burning) return { ...s, trailing: true };
  if (!s.trailing) return s;
  if (s.boost > 0 || s.stored === 0 || speed <= normal + 1e-6) return { ...s, trailing: false };
  return braking ? s : { ...s, stored: spend(s.stored) };
}

/** Seconds of boost earned by a drift charge. */
export const boostFor = (charge: number): 0 | 0.6 | 1.1 | 1.7 => (charge > 2.4 ? 1.7 : charge > 1.4 ? 1.1 : charge > 0.7 ? 0.6 : 0);

/** One fixed step of drifting and boost; `speed` is the kart's speed before the step. */
/** `earning` scales how fast a drift charges. */
export function stepDrift(s: DriftState, input: DriveInput, speed: number, offRoad: boolean, earning = 1): DriftState {
  const held = !!input.drift, latch = s.latch && held;
  let { drift, charge, lean } = s;
  let boost = Math.max(s.boost - STEP, 0), stored = s.stored;
  if (!drift) {
    if (held && !latch && input.steer !== 0 && speed > START_SPEED) { drift = input.steer; charge = 0; }
  } else if (!held || speed < KEEP_SPEED) {
    // only letting go of the key pays out; a drift that dies for lack of speed gives nothing
    if (!held) stored = Math.min(stored + boostFor(charge), BOOST_CAPACITY);
    drift = 0; charge = 0;
  }
  if (drift && !offRoad) charge += (input.steer === drift ? CHARGE_INTO : CHARGE_OTHERWISE) * earning * STEP;
  lean = drift > lean ? Math.min(lean + STEP / EASE, drift) : Math.max(lean - STEP / EASE, drift);
  if (input.brake) boost = 0;
  // a pad's boost runs first, so that none of the stored boost is wasted under it
  const burning = !!input.boost && !input.brake && speed >= 0 && boost === 0 && stored > 0;
  if (burning) stored = spend(stored);
  return { drift, charge, lean, boost, stored, burning, trailing: s.trailing, latch, kick: s.kick };
}
