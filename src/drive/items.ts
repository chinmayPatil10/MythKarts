import { mulberry32 } from '../core/random';
import type { TrackModel } from '../track/trackModel';
import type { KartState } from './handling';
import type { DriveInput } from './input';
import type { Race } from './race';

export type PowerId = 'sandals' | 'shield' | 'bolt' | 'medusa' | 'thread';
export const POWERS: { id: PowerId; name: string }[] = [
  { id: 'sandals', name: 'Hermes’ Sandals' }, { id: 'shield', name: 'Aegis Shield' }, { id: 'bolt', name: 'Zeus’ Bolt' },
  { id: 'medusa', name: 'Medusa’s Gaze' }, { id: 'thread', name: 'Ariadne’s Thread' },
];
export const TEAM_NAMES = ['Gods', 'Titans'];

/** What powers read and change about a kart. The timers are seconds left. */
export type Rider = {
  state: KartState;
  race: Pick<Race, 'progress' | 'finished' | 'started'>;
  power?: PowerId;
  shield?: number;
  slowed?: number;
  stone?: number;
  team?: number;
  /** The item key was down on the last step. */
  pressing?: boolean;
  /** Seconds a bot has held its power. */
  held?: number;
};

const ROWS = [0.22, 0.58, 0.9], ACROSS = [-6, -2, 2, 6];
const REACH = 2.2, RESPAWN = 5;
const SANDALS = 2, THREAD = 1.8, SHIELD = 8, SLOWED = 2.5, SLOW_PACE = 0.6, STONE = 1.2;
const GAZE = 35, BOLT_RANGE = 150, FAR_AHEAD = 60;
/** Bots wait this long, plus up to as much again. */
const BOT_WAIT = 1.2;
const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

/** Chances for the front, middle and back thirds of the field. */
const ODDS: Record<PowerId, [number, number, number]> = {
  sandals: [4, 3, 3], shield: [6, 2, 0], bolt: [0, 3, 2], medusa: [0, 2, 2], thread: [0, 0, 3],
};

export const teamOf = (kart: number): number => kart % 2;

/** Each team's points: the sum of its members' points by place. `order` lists karts from first to last. */
export function teamScores(order: number[], teams: number[]): number[] {
  const scores = [0, 0];
  order.forEach((kart, place) => { scores[teams[kart]] += POINTS[place] ?? 0; });
  return scores;
}

/** A power for a kart in `place` of `field`, `behind` metres behind the leader. */
export function pickPower(place: number, field: number, behind: number, random: () => number): PowerId {
  const third = place <= Math.max(1, Math.floor(field / 3)) ? 0 : place > field - Math.floor(field / 3) ? 2 : 1;
  const choices = POWERS.map(({ id }) => ({ id, odds: id === 'thread' && behind < FAR_AHEAD ? 0 : ODDS[id][third] }));
  let roll = random() * choices.reduce((sum, c) => sum + c.odds, 0);
  for (const c of choices) if ((roll -= c.odds) < 0) return c.id;
  return 'sandals';
}

export function boxPlaces(track: TrackModel): { x: number; y: number; z: number }[] {
  return ROWS.flatMap((share) => {
    const s = track.samples[Math.floor(share * track.samples.length)];
    return ACROSS.map((side) => ({ x: s.pos.x + s.normal.x * side, y: s.pos.y + 1.1, z: s.pos.z + s.normal.z * side }));
  });
}

/** The item boxes and the powers of one race. */
export function createItems(track: TrackModel, seed: number) {
  const places = boxPlaces(track), random = mulberry32(seed);
  /** For each box, the seconds until it is back: 0 means it is there. */
  const waiting = places.map(() => 0);

  const rivals = (karts: Rider[], user: Rider) => karts.filter((k) => k !== user && !k.race.finished && (user.team === undefined || k.team !== user.team));
  const ahead = (karts: Rider[], user: Rider, within: number) => rivals(karts, user)
    .map((k) => ({ k, gap: k.race.progress - user.race.progress }))
    .filter(({ gap }) => gap > 0 && gap <= within)
    .sort((a, b) => a.gap - b.gap).map(({ k }) => k);
  /** A hostile power reaching a kart: a shield takes it instead. */
  const strike = (target: Rider, effect: () => void) => { if ((target.shield ?? 0) > 0) target.shield = 0; else effect(); };
  const boost = (k: Rider, seconds: number) => { k.state = { ...k.state, boost: Math.max(k.state.boost, seconds), kick: true }; };

  const use = (karts: Rider[], user: Rider) => {
    const power = user.power;
    user.power = undefined; user.held = 0;
    if (power === 'sandals') boost(user, SANDALS);
    else if (power === 'thread') boost(user, THREAD);
    else if (power === 'shield') user.shield = SHIELD;
    else if (power === 'bolt') { const [target] = ahead(karts, user, Infinity); if (target) strike(target, () => { target.slowed = SLOWED; }); }
    else if (power === 'medusa') for (const target of ahead(karts, user, GAZE)) strike(target, () => {
      target.stone = STONE;
      // a drift cut short this way earns nothing
      target.state = { ...target.state, drift: 0, charge: 0, latch: true };
    });
  };
  const worthUsing = (karts: Rider[], k: Rider) =>
    k.power === 'bolt' ? ahead(karts, k, BOLT_RANGE).length > 0 : k.power === 'medusa' ? ahead(karts, k, GAZE).length > 0 : true;

  return {
    boxes: (): number[] => waiting,
    /** The top-speed factor powers leave a kart. */
    pace: (k: Rider): number => ((k.slowed ?? 0) > 0 ? SLOW_PACE : 1),
    /** The keys that get through: stone holds the wheel straight and stops drifting and boosting. */
    keys: (k: Rider, input: DriveInput): DriveInput => ((k.stone ?? 0) > 0 ? { ...input, steer: 0, drift: false, boost: false } : input),
    /** One step: boxes, timers and powers used. `held` is each kart's keys, null for a bot. */
    step(karts: Rider[], held: (DriveInput | null | undefined)[], dt: number): void {
      waiting.forEach((w, i) => { waiting[i] = Math.max(0, w - dt); });
      const order = [...karts].sort((a, b) => b.race.progress - a.race.progress);
      karts.forEach((k, i) => {
        for (const timer of ['shield', 'slowed', 'stone'] as const) if (k[timer]) k[timer] = Math.max(0, k[timer]! - dt);
        if (!k.power && !k.race.finished) {
          const box = places.findIndex((p, n) => !waiting[n] && Math.hypot(p.x - k.state.x, p.z - k.state.z) < REACH);
          if (box >= 0) {
            waiting[box] = RESPAWN;
            k.power = pickPower(order.indexOf(k) + 1, karts.length, order[0].race.progress - k.race.progress, random);
            k.held = 0;
          }
        }
        const keys = held[i];
        if (keys) {
          // a press, not a hold
          if (keys.item && !k.pressing && k.power) use(karts, k);
          k.pressing = !!keys.item;
        } else if (k.power) {
          k.held = (k.held ?? 0) + dt;
          if (k.held > BOT_WAIT * (1 + random()) && worthUsing(karts, k)) use(karts, k);
        }
      });
    },
  };
}
export type Items = ReturnType<typeof createItems>;
