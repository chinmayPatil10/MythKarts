import type { KartEvent, Racer } from '../drive/field';
import type { DriveInput } from '../drive/input';
import type { KartState } from '../drive/handling';
import { createDriveStep } from '../drive/step';
import { parseBuild, statsFor } from '../karts/custom';
import { inputToKeys, keysToInput, RESET } from './protocol';
import type { RaceWorld } from './raceWorld';
import type { Phase, Snapshot } from './room';

/** Other karts are drawn this many server steps (100 ms) in the past, and may drift this far before a jump. */
const BEHIND = 12, SLACK = 24;
const KEPT = 40;

const mixAngle = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

function between(a: KartState, b: KartState, t: number): KartState {
  const mix = (p: number, q: number) => p + (q - p) * t, near = t < 0.5 ? a : b;
  return {
    ...near,
    x: mix(a.x, b.x), z: mix(a.z, b.z), vx: mix(a.vx, b.vx), vz: mix(a.vz, b.vz), speed: mix(a.speed, b.speed),
    steer: mix(a.steer, b.steer), lean: mix(a.lean, b.lean), heading: mixAngle(a.heading, b.heading, t),
  };
}

/**
 * The karts of an online race as one player sees them, stepped like the offline field. The
 * player's own kart (number 0 here) is predicted from their keys and corrected to the server's
 * word; the others follow the server's snapshots a little behind.
 */
export function createOnlineField(world: RaceWorld, id: number) {
  const drive = createDriveStep(world.track, world.ground, world.limits);
  /** Server kart numbers in the order used here: the player first. */
  let order: number[] = [], cast: Snapshot['cast'] = [], phase: Phase = 'lobby', count = 0;
  let history: Snapshot[] = [], cursor = 0, seq = 0, sent = 0, resetting = false;
  let boxes: number[] = [];
  /** Keys the server has not yet confirmed, by step number. */
  let pending: { seq: number; keys: number }[] = [];

  const moving = () => phase === 'racing' || phase === 'results';

  /** One predicted step of the player's own kart. */
  const predict = (me: Racer, keys: number) => {
    if (keys & RESET) { me.state = { ...world.ground.returnPose(me.index), stored: me.state.stored }; me.touching = false; }
    let input = keysToInput(keys), pace = 1;
    // powers used on you slow or hold your prediction as they do on the server
    if ((me.stone ?? 0) > 0) input = { ...input, steer: 0, drift: false, boost: false };
    if ((me.slowed ?? 0) > 0) pace = 0.6;
    const next = drive(me, input, 1, pace, me.stats);
    me.previous = next.returned ? next.state : me.state;
    me.state = next.state; me.index = next.index; me.touching = next.touching;
    return next;
  };

  const racer = (from: Snapshot['karts'][number]): Racer => ({ ...from, previous: from.state, lane: 0, stuck: 0 });

  /** Places the other karts at the moment `cursor` of the server's history. */
  const follow = () => {
    let to = history.findIndex((s) => s.step >= cursor);
    if (to < 0) to = history.length - 1;
    const from = Math.max(0, to - 1), a = history[from], b = history[to];
    const t = b.step > a.step ? Math.min(1, Math.max(0, (cursor - a.step) / (b.step - a.step))) : 1;
    order.forEach((n, i) => {
      if (!i) return;
      const k = field.karts[i];
      k.previous = k.state;
      k.state = between(a.karts[n].state, b.karts[n].state, t);
      k.index = (t < 0.5 ? a : b).karts[n].index;
    });
  };

  const field = {
    karts: [] as Racer[],
    returns: () => 0,
    cast: () => order.map((n) => cast[n]),
    boxes: (): number[] => boxes,
    phase: () => phase,
    count: () => count,
    /** The server decides when the race starts and restarts. */
    go(): void {},
    restart(): void {},
    putBack(i: number): void { if (i === 0) resetting = true; },
    step(input: DriveInput, _hill: number): KartEvent[] {
      if (!field.karts.length || !moving()) return [{ kart: 0, hit: false, returned: false }];
      const keys = inputToKeys(input) | (resetting ? RESET : 0);
      resetting = false;
      pending.push({ seq: ++seq, keys });
      const next = predict(field.karts[0], keys);
      cursor++;
      follow();
      return [{ kart: 0, hit: next.hit, returned: next.returned }];
    },
    /** The keys not yet sent: the first step's number and the keys, or null if there are none. */
    take(): { seq: number; keys: number[] } | null {
      const fresh = pending.filter((p) => p.seq > sent).slice(-60);
      if (!fresh.length) return null;
      sent = fresh[fresh.length - 1].seq;
      return { seq: fresh[0].seq, keys: fresh.map((p) => p.keys) };
    },
    /** Takes the server's word. */
    apply(snap: Snapshot): void {
      // a race this player is not part of is none of their business
      if (!snap.cast.some((c) => c.id === id)) return;
      const fresh = !field.karts.length || (snap.phase === 'countdown' && phase !== 'countdown');
      phase = snap.phase; count = snap.count;
      if (!snap.karts.length) return;
      if (fresh) {
        cast = snap.cast;
        const mine = Math.max(0, cast.findIndex((c) => c.id === id));
        order = [mine, ...cast.map((_, i) => i).filter((i) => i !== mine)];
        field.karts = order.map((n) => racer(snap.karts[n]));
        // your parts change how your kart is predicted
        field.karts[0].stats = statsFor(parseBuild(cast[mine].build ?? ''));
        history = []; cursor = 0; seq = 0; sent = 0; pending = [];
      }
      history.push(snap);
      if (history.length > KEPT) history.shift();
      // keep the others' clock a steady distance behind the newest word, easing rather than jumping
      const target = snap.step - BEHIND;
      cursor = Math.abs(target - cursor) > SLACK ? target : cursor + (target - cursor) * 0.1;
      boxes = snap.boxes;
      order.forEach((n, i) => {
        const { race, power, shield, slowed, stone, team } = snap.karts[n];
        Object.assign(field.karts[i], { race, power, shield, slowed, stone, team });
      });

      const me = field.karts[0], word = snap.karts[order[0]], used = snap.acks[id] ?? 0;
      pending = pending.filter((p) => p.seq > used);
      const drawnFrom = me.previous;
      Object.assign(me, { state: word.state, previous: word.state, index: word.index, touching: word.touching });
      if (!moving()) return;
      for (const p of pending) predict(me, p.keys);
      if (!pending.length) me.previous = drawnFrom;
    },
  };
  return field;
}
export type OnlineField = ReturnType<typeof createOnlineField>;
