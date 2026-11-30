import type { TrackModel } from '../track/trackModel';
import { STEP } from './time';

export const LAPS = 3;

export type Race = {
  /** Distance along the loop at the last step (m). */
  at: number;
  /** Metres driven forward from the start line; negative before it. Reversing takes it away. */
  progress: number;
  /** The line has been crossed and the clock runs. */
  started: boolean;
  /** Race time (s). */
  time: number;
  /** Times of the completed laps (s). */
  laps: number[];
  finished: boolean;
  /** How many laps this race is. */
  total: number;
};

/** How far along the loop a point is, between samples too: 0 up to the track's length. */
export function distanceAlong(track: TrackModel, x: number, z: number, index: number): number {
  const s = track.samples[index], flat = Math.hypot(s.tangent.x, s.tangent.z) || 1;
  const along = ((x - s.pos.x) * s.tangent.x + (z - s.pos.z) * s.tangent.z) / flat;
  return (s.dist + along + track.length) % track.length;
}

/** A new race for a kart standing `at` along the loop; the far half of the loop is behind the line. */
export function startRace(at: number, length: number, total = LAPS): Race {
  return { at, progress: at > length / 2 ? at - length : at, started: false, time: 0, laps: [], finished: false, total };
}

/** Starts the clock now, for a start signalled before the line is reached. */
export const startClock = (race: Race): Race => ({ ...race, started: true });

/** One fixed step of the race, with the kart now `at` along the loop. */
export function stepRace(race: Race, at: number, length: number): Race {
  let moved = at - race.at;
  if (moved > length / 2) moved -= length;
  if (moved < -length / 2) moved += length;
  const progress = race.progress + moved;
  if (!race.started) return { ...race, at, progress, started: progress >= 0 };
  if (race.finished) return { ...race, at, progress };
  const time = race.time + STEP;
  let { laps } = race;
  if (progress >= (laps.length + 1) * length) laps = [...laps, time - laps.reduce((sum, lap) => sum + lap, 0)];
  return { ...race, at, progress, started: true, time, laps, finished: laps.length >= race.total };
}

/** The lap being driven, from 1 to the last. */
export const currentLap = (race: Race): number => Math.min(race.laps.length + 1, race.total);
