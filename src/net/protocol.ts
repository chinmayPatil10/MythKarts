import type { DriveInput } from '../drive/input';
import { encodeBuild, parseBuild } from '../karts/custom';
import { designById } from '../karts/roster';

/** What players say to the server. Everything from a player is untrusted. */
export type ClientMessage =
  | { type: 'join'; name: string; kart: string; room: string; build?: string }
  | { type: 'settings'; laps: 1 | 3 | 5; bots: boolean; items: boolean; teams: boolean }
  | { type: 'input'; seq: number; keys: number[] }
  | { type: 'start' };

export const MAX_MESSAGE = 4096;
/** What a player may ask to join: quick play, a new lobby, or a code. */
const ROOM = /^(quick|new|[A-Za-z]{2,10}-\d{4})$/;
/** The most steps of keys in one message, and the longest name. */
const MAX_KEYS = 120, MAX_NAME = 16, MAX_BUILD = 64, KEY_BITS = 256;
/** The bit that asks to be put back on the road. */
export const RESET = 64;
/** The bit for the item key. */
export const ITEM = 128;

const THROTTLE = 1, BRAKE = 2, LEFT = 4, RIGHT = 8, DRIFT = 16, BOOST = 32;

/** The keys held for one step, as one number. */
export const inputToKeys = (i: DriveInput): number =>
  (i.throttle ? THROTTLE : 0) | (i.brake ? BRAKE : 0) | (i.steer > 0 ? LEFT : 0) | (i.steer < 0 ? RIGHT : 0) | (i.drift ? DRIFT : 0) | (i.boost ? BOOST : 0) | (i.item ? ITEM : 0);

export const keysToInput = (k: number): DriveInput => ({
  throttle: !!(k & THROTTLE), brake: !!(k & BRAKE),
  steer: ((k & LEFT ? 1 : 0) - (k & RIGHT ? 1 : 0)) as DriveInput['steer'], drift: !!(k & DRIFT), boost: !!(k & BOOST), item: !!(k & ITEM),
});

/** A name safe to show: printable, short, never empty. */
export const tidyName = (name: string): string =>
  name.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim() || 'Racer';

const whole = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;

/** The message in `text`, or null if it is not one the server accepts. */
export function parseClientMessage(text: string): ClientMessage | null {
  if (text.length > MAX_MESSAGE) return null;
  let m: Record<string, unknown>;
  try { m = JSON.parse(text); } catch { return null; }
  if (!m || typeof m !== 'object') return null;
  if (m.type === 'start') return { type: 'start' };
  if (m.type === 'join' && typeof m.name === 'string' && typeof m.kart === 'string' && typeof m.room === 'string' && ROOM.test(m.room))
    return {
      type: 'join', name: tidyName(m.name), kart: designById(m.kart).id, room: m.room,
      ...(typeof m.build === 'string' ? { build: encodeBuild(parseBuild(m.build.slice(0, MAX_BUILD))) } : {}),
    };
  if (m.type === 'settings' && (m.laps === 1 || m.laps === 3 || m.laps === 5) && [m.bots, m.items, m.teams].every((v) => typeof v === 'boolean'))
    return { type: 'settings', laps: m.laps, bots: m.bots as boolean, items: m.items as boolean, teams: m.teams as boolean };
  if (m.type === 'input' && whole(m.seq, Number.MAX_SAFE_INTEGER) && Array.isArray(m.keys) && m.keys.length <= MAX_KEYS && m.keys.every((k) => whole(k, KEY_BITS - 1)))
    return { type: 'input', seq: m.seq, keys: m.keys as number[] };
  return null;
}
