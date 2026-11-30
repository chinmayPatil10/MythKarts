import { createOnlineGame } from '../src/game/online';
import type { ClientMessage } from '../src/net/protocol';
import type { ServerMessage } from '../src/net/client';
import { createRaceWorld } from '../src/net/raceWorld';
import { createRoom } from '../src/net/room';

const world = createRaceWorld();
const gas = { throttle: true, brake: false, steer: 0 as const };

/** A game wired straight to a real room in place of a server. */
function setup() {
  const room = createRoom(world), sent: ClientMessage[] = [], used: (string[] | null)[] = [];
  let say: (m: ServerMessage) => void = () => {}, drop: () => void = () => {}, closed = false, id = 0;
  const game = createOnlineGame(world, { use: (field, designs) => { used.push(field ? designs! : null); } }, (_url, handlers) => {
    say = handlers.message; drop = handlers.closed;
    return {
      send(m) {
        sent.push(m);
        if (m.type === 'join') { id = room.join(m.name, m.kart, m.build)!; say({ type: 'welcome', id, code: 'ZEUS-0001' }); say({ type: 'lobby', code: 'ZEUS-0001', ...room.lobby() }); }
        if (m.type === 'settings') { room.configure(id, m); say({ type: 'lobby', code: 'ZEUS-0001', ...room.lobby() }); }
        if (m.type === 'start' && room.start(id)) say({ type: 'snapshot', ...room.snapshot() });
        if (m.type === 'input') room.input(id, m.seq, m.keys);
      },
      close() { closed = true; room.leave(id); },
    };
  });
  const run = (seconds: number) => { for (let i = 0; i < Math.round(seconds * 60); i++) { room.tick(1 / 60); if (i % 3 === 0) say({ type: 'snapshot', ...structuredClone(room.snapshot()) }); game.frame(i * 1000 / 60); } };
  return { game, room, sent, used, run, say: (m: ServerMessage) => say(m), drop: () => drop(), closed: () => closed };
}

test('menu, lobby, then the race when the host starts', () => {
  const s = setup();
  expect(s.game.state().screen).toBe('off');
  s.game.open(); expect(s.game.state().screen).toBe('menu');
  s.game.join('ws://x', 'Ana', 'bolt', 'new');
  expect([s.game.state().screen, s.game.state().code, s.game.state().isHost]).toEqual(['lobby', 'ZEUS-0001', true]);
  s.game.configure({ laps: 1, bots: false, items: false, teams: false }); expect(s.game.state().lobby!.settings.laps).toBe(1);
  s.game.start();
  expect(s.game.state().screen).toBe('race'); expect(s.used.at(-1)).toEqual(['bolt']);
  expect(s.game.countLabel()).toBe('3');
});
test('keys are sent no more than 60 times a second, and GO shows', () => {
  const s = setup(); s.game.open(); s.game.join('ws://x', 'Ana', 'bolt', 'new'); s.game.start();
  s.run(3.1); expect(s.game.countLabel()).toBe('GO');
  const before = s.sent.length;
  for (let i = 0; i < 240; i++) { s.game.field()!.step(gas, 1); s.game.frame(10_000 + i * 1000 / 240); }
  const sentNow = s.sent.length - before;
  expect(sentNow).toBeGreaterThan(40); expect(sentNow).toBeLessThanOrEqual(61);
});
test('Backspace in a race leaves the room; after results it goes back to the lobby first', () => {
  const s = setup(); s.game.open(); s.game.join('ws://x', 'Ana', 'bolt', 'new'); s.game.start(); s.run(3.1);
  s.say({ type: 'snapshot', ...s.room.snapshot(), phase: 'results' });
  s.game.key('Backspace'); expect([s.game.state().screen, s.closed(), s.used.at(-1)]).toEqual(['lobby', false, null]);
  s.say({ type: 'snapshot', ...s.room.snapshot(), phase: 'results' }); expect(s.game.state().screen).toBe('lobby');
  s.game.key('Backspace'); expect([s.game.state().screen, s.closed()]).toEqual(['menu', true]);
  s.game.key('Backspace'); expect(s.game.state().screen).toBe('off');
});
test('errors and a lost connection come back to the menu with a reason', () => {
  const s = setup(); s.game.open(); s.game.join('ws://x', 'Ana', 'bolt', 'new');
  s.say({ type: 'error', reason: 'No lobby has that code.' });
  expect([s.game.state().screen, s.game.state().message]).toEqual(['menu', 'No lobby has that code.']);
  s.game.join('ws://x', 'Ana', 'bolt', 'new'); s.game.start(); s.drop();
  expect(s.game.state().screen).toBe('menu'); expect(s.game.state().message).toContain('server'); expect(s.used.at(-1)).toBeNull();
});
test('the next race, with someone new in it, is drawn with its own karts', () => {
  const s = setup(); s.game.open(); s.game.join('ws://x', 'Ana', 'bolt', 'new'); s.game.configure({ laps: 1, bots: false, items: false, teams: false }); s.game.start(); s.run(3.1);
  s.say({ type: 'snapshot', ...s.room.snapshot(), phase: 'results' });
  const old = structuredClone(s.room.snapshot()), before = s.used.length;
  // a second person is in the next race
  const next = {
    ...old, phase: 'countdown' as const, count: 3, acks: { 1: 0, 2: 0 },
    cast: [{ kart: 'pod', id: 2, name: 'Cat' }, { kart: 'bolt', id: 1, name: 'Ana' }], karts: [old.karts[0], structuredClone(old.karts[0])],
  };
  s.say({ type: 'snapshot', ...next }); s.say({ type: 'snapshot', ...next });
  expect(s.used.length).toBe(before + 1); expect(s.used.at(-1)).toEqual(['bolt', 'pod']);
});
