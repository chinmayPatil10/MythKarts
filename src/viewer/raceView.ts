import { BOOST_TOP, type DriftState } from '../drive/drift';
import { currentLap, type Race } from '../drive/race';

export const BLOCKS = 5;
/** The drift charge and the boost time that light every block. */
const FULL_CHARGE = 2.4, LONGEST_BOOST = 1.7;
/** The window size from which the cards are drawn full size, and the smallest they get. */
const FULL_WIDTH = 1100, FULL_HEIGHT = 700, SMALLEST = 0.6;

/** Everything the race screen shows. */
export type RaceView = {
  lap: number;
  time: string;
  best: string;
  /** Whole km/h. */
  speed: number;
  /** How far round the speed dial's arc is, 0 to 1. */
  dial: number;
  /** Lit boost blocks. */
  blocks: number;
  finish: null | { laps: string[]; total: string; fastest: number };
};

/** Minutes, seconds and `decimals` places, cut off as a running clock is. */
export function formatTime(sec: number, decimals: 1 | 2): string {
  const per = 10 ** decimals;
  const units = Math.floor(sec * per + 1e-6); // the allowance is for floating-point error
  const minutes = Math.floor(units / (60 * per)), rest = units - minutes * 60 * per;
  return `${minutes}:${String(Math.floor(rest / per)).padStart(2, '0')}.${String(rest % per).padStart(decimals, '0')}`;
}

/** Drifting fills the blocks with the charge, each once reached; boosting shows the time left. */
export function boostBlocks(s: Pick<DriftState, 'drift' | 'charge' | 'boost'>): number {
  const lit = (full: number) => Math.min(full, 1) * BLOCKS;
  // time left rounds up, so the last of a boost still shows
  if (s.boost > 0) return Math.max(0, Math.ceil(lit(s.boost / LONGEST_BOOST) - 1e-6));
  return s.drift ? Math.floor(lit(s.charge / FULL_CHARGE)) : 0;
}

/** How large to draw the cards in a window of this size. */
export const hudScale = (width: number, height: number): number =>
  Math.min(1, Math.max(SMALLEST, Math.min(width / FULL_WIDTH, height / FULL_HEIGHT)));

export function raceView(race: Race, kart: DriftState & { speed: number }, best: number | null): RaceView {
  const speed = Math.abs(kart.speed);
  return {
    lap: currentLap(race),
    time: formatTime(race.time, 1),
    best: best === null ? '–:––' : formatTime(best, 1),
    speed: Math.round(speed * 3.6),
    dial: Math.min(speed / BOOST_TOP, 1),
    blocks: boostBlocks(kart),
    finish: race.finished ? {
      laps: race.laps.map((lap) => formatTime(lap, 2)),
      total: formatTime(race.laps.reduce((sum, lap) => sum + lap, 0), 2),
      fastest: race.laps.indexOf(Math.min(...race.laps)),
    } : null,
  };
}
