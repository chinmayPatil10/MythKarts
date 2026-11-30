import { BOOST_FLOOR, BOOST_TOP, isBoosting, settleBoost, stepDrift, type DriftState } from './drift';
import type { DriveInput } from './input';
import { STEP } from './time';
import type { Stats } from '../karts/custom';

export { STEP };
/** Values tuned by the owner in the driving test (m/s and m/s²). */
export const TOP_SPEED = 45;
const ACCELERATION = 20, BURN_ACCELERATION = 40, OVER_CAP = 18, BRAKE = 34, REVERSE = 12, MAX_REVERSE = 9, COAST = 7;
const STEERING = 2, GRIP = 7.5, DRIFT_GRIP = 2.5, STEER_FADE_SPEED = 56;
/** While drifting: the fixed share of full turn into the drift, and how much steering still counts. */
const DRIFT_TURN = 0.8, DRIFT_STEER = 0.5;
/** Keys are all or nothing, so the steering eases toward them: seconds to full lock and back to straight. */
const STEER_IN = 0.2, STEER_OUT = 0.1;
/** Extra share of turn rate removed at top speed, to calm the kart when it is fast. */
const HIGH_SPEED_CALM = 0.2;
/** Off the road the top speed is halved and extra speed falls away faster. */
const OFF_ROAD_FACTOR = 0.5, OFF_ROAD_OVER_CAP = 40;
/** Share of top speed lost per unit of grade at hill strength 1: about 8 % on an 11.6 % climb. */
const HILL = 0.69;
/** Steep ground off the road must not reverse or double the top speed. */
const MIN_HILL_FACTOR = 0.5, MAX_HILL_FACTOR = 1.5;

const PLAIN: Stats = { speed: 1, accel: 1, grip: 1, boost: 1 };

export type KartState = {
  x: number; z: number; vx: number; vz: number; heading: number; speed: number;
  /** Eased steering, −1..1. */
  steer: number;
} & DriftState;

/** The steering one step on; swapping sides centres first. */
function easeSteering(current: number, wanted: number): number {
  const target = current * wanted < 0 ? 0 : wanted;
  const by = STEP / (Math.abs(target) < Math.abs(current) ? STEER_OUT : STEER_IN);
  return target > current ? Math.min(current + by, target) : Math.max(current - by, target);
}

/** Top speed on a slope; `grade` is rise per metre in the direction the kart faces. */
export const speedCap = (grade: number, strength: number): number =>
  TOP_SPEED * Math.min(MAX_HILL_FACTOR, Math.max(MIN_HILL_FACTOR, 1 - strength * HILL * grade));

/** One fixed step of arcade handling: speed, then steering and heading, then grip, then position. */
export function stepKart(
  s: KartState, input: DriveInput, grade: number, strength: number, offRoad = false, pace = 1, stats: Stats = PLAIN,
): KartState {
  const hilly = speedCap(grade, strength) * pace * stats.speed, hill = hilly / TOP_SPEED;
  const normal = hilly * (offRoad ? OFF_ROAD_FACTOR : 1);
  const sliding = settleBoost(stepDrift(s, input, s.speed, offRoad, stats.boost), input.brake, s.speed, normal);
  const boosting = isBoosting(sliding), { burning } = sliding;
  // a boost raises the cap and ignores the grass
  const cap = boosting ? BOOST_TOP * hill : normal;
  const bleed = offRoad && !boosting ? OFF_ROAD_OVER_CAP : OVER_CAP;
  let speed = s.speed;
  // spending stored boost pushes harder than the gas, with or without it
  const push = burning ? BURN_ACCELERATION : ACCELERATION * stats.accel;
  if ((input.throttle || burning) && speed < cap) speed = Math.min(speed + push * STEP, cap);
  else if (speed > cap) speed = Math.max(speed - bleed * STEP, cap);
  if (input.brake) speed = Math.max(speed - (speed > 0 ? BRAKE : REVERSE) * STEP, -MAX_REVERSE);
  // above the cap the slowdown alone applies, without coasting on top
  if (!input.throttle && !input.brake && !burning && s.speed <= cap) speed -= Math.sign(speed) * Math.min(Math.abs(speed), COAST * STEP);
  // a pad's jump happens once, so a wall hit during its boost still costs speed
  if (boosting && sliding.kick) speed = Math.max(speed, Math.min(BOOST_FLOOR * hill, cap));

  const fast = Math.abs(speed);
  const authority = Math.min(fast / 10, 1) * (1 - 0.35 * Math.min(fast / STEER_FADE_SPEED, 1))
    * (1 - HIGH_SPEED_CALM * Math.min(fast / TOP_SPEED, 1));
  const steer = easeSteering(s.steer, input.steer);
  // plain steering, blending into the drift's tighter turn as the kart leans into it
  const into = Math.abs(sliding.lean);
  const turn = steer * (1 - (1 - DRIFT_STEER) * into) + DRIFT_TURN * sliding.lean;
  const heading = s.heading + turn * STEERING * authority * Math.sign(speed || 1) * STEP;

  const pull = 1 - Math.exp(-(GRIP - (GRIP - DRIFT_GRIP) * into) * stats.grip * STEP);
  const vx = s.vx + (Math.sin(heading) * speed - s.vx) * pull;
  const vz = s.vz + (Math.cos(heading) * speed - s.vz) * pull;
  return { x: s.x + vx * STEP, z: s.z + vz * STEP, vx, vz, heading, speed, steer, ...sliding, kick: false };
}
