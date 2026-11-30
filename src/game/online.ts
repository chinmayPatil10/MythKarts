import type { Connect, Connection, ServerMessage } from '../net/client';
import { createOnlineField, type OnlineField } from '../net/online';
import type { RaceWorld } from '../net/raceWorld';
import type { Lobby, Settings } from '../net/room';

export type OnlineState = {
  screen: 'off' | 'menu' | 'lobby' | 'race';
  message: string;
  lobby: Lobby | null;
  code: string;
  /** Your player number in the room. */
  me: number;
  isHost: boolean;
};

/** What the game does with the karts of an online race: draws them in place of the offline ones. */
export type OnlineStage = { use(field: OnlineField | null, designs?: string[]): void };

const SEND_EVERY = 1000 / 60 - 1, GO_SHOWN = 1000;
const NO_SERVER = 'The race server cannot be reached.';

/** The online side of the game: the menu, the room and which screen is showing. */
export function createOnlineGame(world: RaceWorld, stage: OnlineStage, connect: Connect) {
  let screen: OnlineState['screen'] = 'off', message = '', lobby: Lobby | null = null, code = '', me = 0;
  let link: Connection | null = null, field: OnlineField | null = null;
  /** The player left the results to look at the lobby. */
  let dismissed = false, lastSent = -Infinity, now = 0, wentAt = -Infinity, wasCounting = false;

  const leaveRace = () => { if (screen === 'race') stage.use(null); };
  const disconnect = (why = '') => {
    leaveRace();
    link?.close(); link = null; field = null; lobby = null; code = ''; me = 0;
    screen = 'menu'; message = why;
  };

  const hear = (m: ServerMessage) => {
    if (m.type === 'error') return disconnect(m.reason);
    if (m.type === 'welcome') { me = m.id; code = m.code; field = createOnlineField(world, me); screen = 'lobby'; message = ''; return; }
    if (m.type === 'lobby') { lobby = m; return; }
    if (!field) return;
    // a countdown after anything else is a new race, with its own karts
    const fresh = m.phase === 'countdown' && field.phase() !== 'countdown';
    field.apply(m);
    if (!field.karts.length) return;
    if (m.phase === 'countdown') dismissed = false;
    if (wasCounting && m.phase === 'racing') wentAt = now;
    wasCounting = m.phase === 'countdown';
    if ((screen === 'lobby' && !dismissed && m.phase !== 'lobby') || (screen === 'race' && fresh)) {
      screen = 'race';
      stage.use(field, field.cast().map((c) => (c.build ? `${c.kart}:${c.build}` : c.kart)));
    }
  };

  return {
    state: (): OnlineState => ({ screen, message, lobby, code, me, isHost: !!lobby && lobby.host === me }),
    field: () => field,
    /** Opens the online menu. */
    open(): void { if (screen === 'off') { screen = 'menu'; message = ''; } },
    join(url: string, name: string, kart: string, room: string, build?: string): void {
      disconnect();
      link = connect(url, { message: hear, closed: () => disconnect(NO_SERVER) });
      message = 'Connecting…';
      link.send({ type: 'join', name, kart, room, build });
    },
    start(): void { link?.send({ type: 'start' }); },
    configure(settings: Settings): void { link?.send({ type: 'settings', ...settings }); },
    /** Leaves the race for the lobby, the lobby for the menu, or the menu altogether. */
    back(): void {
      if (screen === 'race' && field?.phase() === 'results') { leaveRace(); screen = 'lobby'; dismissed = true; }
      else if (screen === 'menu') { screen = 'off'; link?.close(); link = null; }
      else disconnect();
    },
    key(pressed: string): void {
      if (pressed === 'Backspace') this.back();
      else if ((pressed === 'Enter' || pressed === 'NumpadEnter') && screen === 'race' && field?.phase() === 'results') this.start();
    },
    /** 3, 2, 1, GO, or nothing. */
    countLabel(): string | null {
      if (screen !== 'race' || !field) return null;
      if (field.phase() === 'countdown') return String(Math.max(1, Math.ceil(field.count() - 1e-6)));
      return now - wentAt < GO_SHOWN ? 'GO' : null;
    },
    /** Call every frame with the time in ms: sends the keys held since the last time. */
    frame(time: number): void {
      now = time;
      if (screen !== 'race' || !field || time - lastSent < SEND_EVERY) return;
      const keys = field.take();
      if (!keys) return;
      lastSent = time;
      link?.send({ type: 'input', ...keys });
    },
  };
}
export type OnlineGame = ReturnType<typeof createOnlineGame>;
