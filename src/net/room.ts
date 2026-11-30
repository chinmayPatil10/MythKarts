import { createField, standings, type Field, type Racer } from '../drive/field';
import { teamScores } from '../drive/items';
import type { DriveInput } from '../drive/input';
import { STEP } from '../drive/time';
import { parseBuild, statsFor } from '../karts/custom';
import { designById, ROSTER } from '../karts/roster';
import { keysToInput, RESET } from './protocol';
import type { RaceWorld } from './raceWorld';

export type Phase = 'lobby' | 'countdown' | 'racing' | 'results';
export type Settings = { laps: 1 | 3 | 5; bots: boolean; items: boolean; teams: boolean };
export type Lobby = {
  host: number; phase: Phase; settings: Settings;
  /** A quick play room, which starts by itself. */
  public: boolean;
  players: { id: number; name: string; kart: string; score: number }[];
  /** Races each team has won. */
  wins: number[];
};
export type Snapshot = {
  phase: Phase;
  /** Seconds of countdown left. */
  count: number;
  /** Server steps since the race began. */
  step: number;
  /** Who drives what, by kart number: a kart design and, for a person, their id and name. */
  cast: { kart: string; id: number | null; name: string; build?: string }[];
  karts: Pick<Racer, 'state' | 'index' | 'touching' | 'race' | 'power' | 'shield' | 'slowed' | 'stone' | 'team'>[];
  /** For each item box, seconds until it is back. */
  boxes: number[];
  /** For each player id, the last of their numbered steps the server has used. */
  acks: Record<number, number>;
  /** Kart numbers from first place to last. */
  order: number[];
};

const SEATS = 8, COUNTDOWN = 3, MAX_FRAME = 0.25;
/** Points for first place downward. */
const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
/** More waiting steps than this means the player has fallen behind: the old ones are dropped. */
const MAX_WAITING = 30;
/** The race ends this long after the first person finishes, whoever is still out. */
const GRACE = 60;

type Player = { id: number; name: string; kart: string; build: string; score: number; waiting: { seq: number; keys: number }[]; held: DriveInput; acked: number; newest: number };

const idle: DriveInput = { throttle: false, brake: false, steer: 0 };

/** One race room: who is in it, and the race the server referees. It knows nothing of the network. */
export function createRoom(world: RaceWorld, options: { public?: boolean } = {}) {
  const players: Player[] = [];
  let settings: Settings = { laps: 3, bots: true, items: true, teams: false };
  const wins = [0, 0];
  let nextId = 1, phase: Phase = 'lobby', count = 0, pending = 0, steps = 0, sinceFirst = 0;
  let field: Field | null = null;
  /** The people in the running race, by kart number; null once they have left. */
  let seats: (Player | null)[] = [], cast: Snapshot['cast'] = [];

  /** Kart designs nobody has taken. */
  const free = () => {
    const taken = new Set(players.map((p) => p.kart));
    return ROSTER.map((d) => d.id).filter((id) => !taken.has(id));
  };

  return {
    field: () => field,
    empty: () => players.length === 0,
    lobby: (): Lobby => ({
      host: players[0]?.id ?? 0, phase, settings, public: !!options.public, wins: [...wins],
      players: players.map(({ id, name, kart, score }) => ({ id, name, kart, score })),
    }),
    /** The host's choices for the next race. */
    configure(id: number, next: Settings): boolean {
      if (players[0]?.id !== id || phase === 'countdown' || phase === 'racing') return false;
      settings = { laps: next.laps, bots: next.bots, items: next.items, teams: next.teams };
      return true;
    },
    /** The new player's id, or null if the room is full or racing. */
    join(name: string, kart: string, build = ''): number | null {
      if (players.length >= SEATS || phase === 'countdown' || phase === 'racing') return null;
      const spare = free(), wanted = designById(kart).id;
      const player: Player = { id: nextId++, name, kart: spare.includes(wanted) ? wanted : spare[0], build, score: 0, waiting: [], held: idle, acked: 0, newest: 0 };
      players.push(player);
      return player.id;
    },
    leave(id: number): void {
      const at = players.findIndex((p) => p.id === id);
      if (at < 0) return;
      players.splice(at, 1);
      seats = seats.map((p) => (p?.id === id ? null : p));
      // nobody left to race for
      if (!players.length) { field = null; seats = []; cast = []; phase = 'lobby'; }
    },
    /** Starts a race, if the host asks and none is running. */
    start(id: number): boolean {
      if (players[0]?.id !== id || phase === 'countdown' || phase === 'racing') return false;
      const bots = settings.bots ? SEATS - players.length : 0;
      field = createField(world.track, world.ground, world.limits, bots, players.length, settings.laps, settings);
      seats = [...players];
      const others = free();
      cast = [
        ...players.map((p) => ({ kart: p.kart, id: p.id, name: p.name, build: p.build })),
        ...Array.from({ length: bots }, (_, i) => ({ kart: others[i], id: null, name: designById(others[i]).name })),
      ];
      players.forEach((p, i) => { field!.karts[i].stats = statsFor(parseBuild(p.build)); });
      for (const p of players) Object.assign(p, { waiting: [], held: idle, acked: 0, newest: 0 });
      phase = 'countdown'; count = COUNTDOWN; pending = 0; steps = 0; sinceFirst = 0;
      return true;
    },
    /** Keys for the steps numbered from `seq`. */
    input(id: number, seq: number, keys: number[]): void {
      const p = players.find((x) => x.id === id);
      if (!p || (phase !== 'racing' && phase !== 'results')) return;
      keys.forEach((k, i) => {
        if (seq + i <= p.newest) return;
        p.newest = seq + i;
        p.waiting.push({ seq: p.newest, keys: k });
      });
      if (p.waiting.length > MAX_WAITING) p.waiting.splice(0, p.waiting.length - MAX_WAITING);
    },
    tick(dt: number): void {
      if (!field) return;
      if (phase === 'countdown') {
        count -= dt;
        if (count > 1e-6) return;
        phase = 'racing'; count = 0; field.go();
        return;
      }
      // after the results the karts carry on
      for (pending += Math.min(dt, MAX_FRAME); pending >= STEP - 1e-9; pending -= STEP) {
        const held = seats.map((p, seat) => {
          if (!p) return null;
          const next = p.waiting.shift();
          if (next && next.keys & RESET) field!.putBack(seat);
          // with nothing new, the keys stay as they were
          if (next) { p.held = keysToInput(next.keys); p.acked = next.seq; }
          return p.held;
        });
        field.step(held, 1);
        steps++;
        if (phase !== 'racing') continue;
        const people = field.karts.filter((_, i) => seats[i]);
        if (people.some((k) => k.race.finished)) sinceFirst += STEP;
        if (people.every((k) => k.race.finished) || sinceFirst >= GRACE) {
          phase = 'results';
          // people score by their place among everyone
          const order = standings(field.karts);
          order.forEach((kart, place) => { const p = seats[kart]; if (p) p.score += POINTS[place]; });
          if (field.karts[0].team !== undefined) {
            const [gods, titans] = teamScores(order, field.karts.map((k) => k.team!));
            if (gods !== titans) wins[gods > titans ? 0 : 1]++;
          }
        }
      }
    },
    snapshot(): Snapshot {
      const karts = field?.karts ?? [];
      return {
        phase, count, step: steps, cast,
        karts: karts.map(({ state, index, touching, race, power, shield, slowed, stone, team }) => ({ state, index, touching, race, power, shield, slowed, stone, team })),
        boxes: field?.boxes() ?? [],
        acks: Object.fromEntries(players.map((p) => [p.id, p.acked])),
        order: standings(karts),
      };
    },
  };
}
export type Room = ReturnType<typeof createRoom>;
