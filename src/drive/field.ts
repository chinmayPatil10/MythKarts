import type { Stats } from '../karts/custom';
import type { TrackModel } from '../track/trackModel';
import { botInput, botPace } from './bots';
import { resolveBumps } from './bump';
import type { Ground } from './ground';
import type { KartState } from './handling';
import type { DriveInput } from './input';
import type { Limits } from './limits';
import { distanceAlong, LAPS, startClock, startRace, stepRace, type Race } from './race';
import { createDriveStep } from './step';
import { createItems, teamOf, type Rider } from './items';
import { STEP } from './time';

/** Grid places as [metres behind the line, metres left of centre]. The player takes the first. */
const GRID: [number, number][] = [[26, 3.5], [26, -3.5], [19, 3.5], [19, -3.5], [12, 3.5], [12, -3.5], [5, 3.5], [5, -3.5]];
/** For each bot: its top speed as a share of the player's, and the lane it likes. Faster ones start further up. */
const BOTS: { skill: number; lane: number }[] = [
  { skill: 0.88, lane: -3 }, { skill: 0.86, lane: 3 }, { skill: 0.9, lane: -5 }, { skill: 0.92, lane: 5 },
  { skill: 0.94, lane: -1 }, { skill: 0.96, lane: 1 }, { skill: 0.98, lane: 0 },
];
/** A kart this close in front and this nearly in line is passed, this far to its side. */
const SEE_AHEAD = 14, IN_LINE = 3.2, PASS_BY = 3.8, WIDEST_LANE = 6.5, LANE_RATE = 4;
/** A bot slower than this, or facing this far from forwards, for this long is put back. */
const STUCK_SPEED = 4, WRONG_WAY = 2.2, STUCK_TIME = 2;
const FINISHED_PACE = 0.7;

export type Racer = Rider & {
  state: KartState;
  /** The state one step before, for drawing between the two. */
  previous: KartState;
  index: number;
  touching: boolean;
  race: Race;
  /** Metres left of centre the bot is steering for. */
  lane: number;
  /** How long a bot has been stuck (s). */
  stuck: number;
  /** What the kart's parts change; none for a stock kart. */
  stats?: Stats;
};

export type KartEvent = { kart: number; hit: boolean; returned: boolean };

/** Kart numbers from first place to last: finishers by time, then the rest by distance driven. */
export function standings(karts: { race: Pick<Race, 'progress' | 'finished' | 'time'> }[]): number[] {
  return karts.map((_, i) => i).sort((a, b) => {
    const p = karts[a].race, q = karts[b].race;
    if (p.finished || q.finished) return p.finished && q.finished ? p.time - q.time : p.finished ? -1 : 1;
    return q.progress - p.progress;
  });
}

/**
 * All the karts of a race, stepped together: first the `humans` driven by keys (one, offline),
 * then the bots. The humans take the back of the grid.
 */
export function createField(
  track: TrackModel, ground: Ground, limits: Limits, bots: number, humans = 1, laps = LAPS,
  rules: { items?: boolean; teams?: boolean } = {},
) {
  const drive = createDriveStep(track, ground, limits), spacing = track.length / track.samples.length;
  const beside = (index: number, lane: number): KartState => {
    const s = track.samples[index];
    return { ...ground.returnPose(index), x: s.pos.x + s.normal.x * lane, z: s.pos.z + s.normal.z * lane };
  };
  const onGrid = (i: number): Racer => {
    const [behind, lateral] = GRID[i], index = track.samples.length - Math.round(behind / spacing);
    const state = beside(index, lateral);
    const race = startRace(distanceAlong(track, state.x, state.z, index), track.length, laps);
    return { state, previous: state, index, touching: false, race, lane: lateral, stuck: 0, ...(rules.teams ? { team: teamOf(i) } : {}) };
  };
  const grid = () => Array.from({ length: humans + bots }, (_, i) => onGrid(i));
  /** The skill and lane of the bot driving kart `i`, a human's too once they have left. */
  const botFor = (i: number) => BOTS[(i < humans ? i : i - humans) % BOTS.length];
  let returns = 0, races = 0;
  const powers = () => (rules.items ? createItems(track, 7 + races) : null);
  let items = powers();

  /** Moves a bot's lane toward its own, or round the kart just ahead. */
  const steerRound = (karts: Racer[], i: number) => {
    const me = karts[i], mine = track.lateral(me.state.x, me.state.z, me.index);
    let target = botFor(i).lane, nearest = SEE_AHEAD;
    karts.forEach((other, j) => {
      // distance ahead on the road, so that karts a lap apart are seen too
      const gap = (other.race.at - me.race.at + track.length) % track.length;
      if (j === i || gap <= 0 || gap >= nearest) return;
      const theirs = track.lateral(other.state.x, other.state.z, other.index);
      // in the way of where the bot is, or of the lane it would go back to
      if (Math.abs(theirs - mine) >= IN_LINE && Math.abs(theirs - botFor(i).lane) >= IN_LINE) return;
      nearest = gap;
      target = theirs + (theirs > 0 ? -PASS_BY : PASS_BY);
    });
    target = Math.min(WIDEST_LANE, Math.max(-WIDEST_LANE, target));
    me.lane += Math.min(LANE_RATE * STEP, Math.max(-LANE_RATE * STEP, target - me.lane));
  };

  const field = {
    karts: grid(),
    /** For each item box, seconds until it is back; empty without powers. */
    boxes: (): number[] => items?.boxes() ?? [],
    /** Times any kart has been put back on the road without asking. */
    returns: () => returns,
    /** One fixed step of every kart: driving, bumping, then the race. */
    step(input: DriveInput | (DriveInput | null)[], hill: number): KartEvent[] {
      const karts = field.karts, events: KartEvent[] = [];
      const held = Array.isArray(input) ? input : [input];
      const person = (i: number) => i < humans && !!held[i];
      // bots measure their lead or gap against the leading person
      const lead = Math.max(...karts.filter((_, i) => person(i)).map((k) => k.race.progress), -Infinity);
      items?.step(karts, karts.map((_, i) => (person(i) ? held[i] : null)), STEP);
      karts.forEach((k, i) => {
        const pressed = person(i) ? held[i]! : botInput(track, k.state, k.index, k.lane);
        const keys = items ? items.keys(k, pressed) : pressed;
        const gap = Number.isFinite(lead) ? k.race.progress - lead : 0;
        const pace = person(i) ? 1 : k.race.finished ? FINISHED_PACE : botPace(gap, botFor(i).skill);
        const next = drive(k, keys, hill, pace * (items?.pace(k) ?? 1), k.stats);
        k.previous = next.returned ? next.state : k.state;
        k.state = next.state; k.index = next.index; k.touching = next.touching;
        if (next.returned) returns++;
        events.push({ kart: i, hit: next.hit, returned: next.returned });
      });
      resolveBumps(karts.map((k) => k.state)).forEach((state, i) => { karts[i].state = state; });
      karts.forEach((k, i) => {
        k.race = stepRace(k.race, distanceAlong(track, k.state.x, k.state.z, k.index), track.length);
        if (person(i)) return;
        steerRound(karts, i);
        const forward = Math.atan2(track.samples[k.index].tangent.x, track.samples[k.index].tangent.z);
        const turned = Math.abs(Math.atan2(Math.sin(k.state.heading - forward), Math.cos(k.state.heading - forward)));
        k.stuck = Math.abs(k.state.speed) < STUCK_SPEED || turned > WRONG_WAY ? k.stuck + STEP : 0;
        if (k.stuck > STUCK_TIME) {
          k.state = k.previous = { ...beside(k.index, k.lane), stored: k.state.stored };
          k.touching = false; k.stuck = 0; returns++;
          events[i].returned = true;
        }
      });
      return events;
    },
    /** GO: every clock starts. */
    go(): void { for (const k of field.karts) k.race = startClock(k.race); },
    /** Puts one kart back on the middle of the road where it is, stopped. */
    putBack(i: number): void {
      const k = field.karts[i];
      k.state = k.previous = { ...ground.returnPose(k.index), stored: k.state.stored };
      k.touching = false;
    },
    /** Everyone back on the grid for a new race, each keeping their parts. */
    restart(): void {
      const stats = field.karts.map((k) => k.stats);
      races++; items = powers();
      field.karts = grid(); returns = 0;
      field.karts.forEach((k, i) => { k.stats = stats[i]; });
    },
  };
  return field;
}
export type Field = ReturnType<typeof createField>;
