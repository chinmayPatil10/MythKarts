import type { RaceWorld } from './raceWorld';
import { createRoom, type Room } from './room';

const WORDS = ['ZEUS', 'HERA', 'ARES', 'ATHENA', 'HERMES', 'APOLLO', 'NIKE', 'IRIS', 'ATLAS', 'HELIOS', 'PAN', 'GAIA'];
const MAX_ROOMS = 200;
/** A quick play room starts this long after someone arrives, or after its results. */
const WAIT = 10, WAIT_AFTER_RESULTS = 15;
/** How long an empty private room is kept (s). */
const KEEP_EMPTY = 12 * 3600;

type Held = { room: Room; public: boolean; waiting: number; empty: number };

/** All the rooms on a server, found by code. */
export function createRegistry(world: RaceWorld, random: () => number = Math.random) {
  const rooms = new Map<string, Held>();
  let counter = 0;

  const newCode = () => {
    // the counter keeps codes apart even when chance repeats itself
    for (;;) {
      const code = `${WORDS[Math.floor(random() * WORDS.length)]}-${String((Math.floor(random() * 10000) + counter++ * 37) % 10000).padStart(4, '0')}`;
      if (!rooms.has(code)) return code;
    }
  };
  const open = (isPublic: boolean): [string, Held] | null => {
    if (rooms.size >= MAX_ROOMS) return null;
    const code = newCode(), held = { room: createRoom(world, { public: isPublic }), public: isPublic, waiting: 0, empty: 0 };
    rooms.set(code, held);
    return [code, held];
  };

  return {
    room: (code: string): Room | undefined => rooms.get(code)?.room,
    rooms: (): [string, Room][] => [...rooms].map(([code, held]) => [code, held.room]),
    /** Joins quick play, a new lobby or a code; null if that is not possible. */
    join(name: string, kart: string, wanted: string, build = ''): { code: string; id: number; room: Room } | null {
      let found: [string, Held] | null | undefined;
      if (wanted === 'new') found = open(false);
      else if (wanted === 'quick') {
        found = [...rooms].find(([, h]) => {
          const lobby = h.room.lobby();
          return h.public && lobby.players.length < 8 && (lobby.phase === 'lobby' || lobby.phase === 'results');
        }) ?? open(true);
      } else {
        const code = wanted.toUpperCase(), held = rooms.get(code);
        found = held && [code, held];
      }
      if (!found) return null;
      const [code, held] = found, id = held.room.join(name, kart, build);
      if (id === null) return null;
      held.empty = 0;
      return { code, id, room: held.room };
    },
    leave(code: string, id: number): void { rooms.get(code)?.room.leave(id); },
    tick(dt: number): void {
      for (const [code, held] of rooms) {
        if (held.room.empty()) {
          held.empty += dt;
          if (held.public || held.empty > KEEP_EMPTY) rooms.delete(code);
          continue;
        }
        const before = held.room.lobby().phase;
        held.room.tick(dt);
        if (!held.public || before === 'countdown' || before === 'racing') { held.waiting = 0; continue; }
        held.waiting += dt;
        const host = held.room.lobby().host;
        if (held.waiting >= (before === 'results' ? WAIT_AFTER_RESULTS : WAIT) && held.room.start(host)) held.waiting = 0;
      }
    },
  };
}
export type Registry = ReturnType<typeof createRegistry>;
