import { botInput } from '../src/drive/bots';
import { createRoom } from '../src/net/room';
import { inputToKeys } from '../src/net/protocol';
import { createRaceWorld } from '../src/net/raceWorld';

const world = createRaceWorld();
const GAS = inputToKeys({ throttle: true, brake: false, steer: 0 });
const run = (room: ReturnType<typeof createRoom>, seconds: number, each?: () => void) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) { each?.(); room.tick(1 / 60); }
};

test('up to eight join; the first is host; each gets their own kart', () => {
  const room = createRoom(world);
  const ids = Array.from({ length: 8 }, (_, i) => room.join(`P${i}`, 'bolt'));
  expect(ids.every((id) => id !== null)).toBe(true); expect(new Set(ids).size).toBe(8);
  expect(room.join('ninth', 'bolt')).toBeNull();
  const lobby = room.lobby();
  expect(lobby.host).toBe(ids[0]); expect(new Set(lobby.players.map((p) => p.kart)).size).toBe(8);
});
test('only the host starts; a countdown holds everyone, then bots fill the field', () => {
  const room = createRoom(world), host = room.join('A', 'bolt')!, other = room.join('B', 'helios')!;
  expect(room.start(other)).toBe(false); expect(room.start(host)).toBe(true); expect(room.start(host)).toBe(false);
  expect(room.join('late', 'pod')).toBeNull();
  room.input(host, 1, [GAS]);
  const before = room.snapshot();
  expect(before.phase).toBe('countdown'); expect(before.karts.length).toBe(8); expect(before.cast.length).toBe(8);
  run(room, 2.9); expect(room.snapshot().karts.map((k) => k.state.z)).toEqual(before.karts.map((k) => k.state.z));
  run(room, 0.2); expect(room.snapshot().phase).toBe('racing'); expect(room.snapshot().karts.every((k) => k.race.started)).toBe(true);
});
test('the server moves karts only by the keys it was sent, and says which it has used', () => {
  const room = createRoom(world), a = room.join('A', 'bolt')!, b = room.join('B', 'pod')!;
  room.start(a); run(room, 3.1);
  let seq = 0;
  run(room, 2, () => { room.input(a, seq + 1, [GAS, GAS]); seq += 2; });
  const snap = room.snapshot();
  expect(snap.karts[0].state.speed).toBeGreaterThan(25); expect(snap.karts[1].state.speed).toBeLessThan(5);
  expect(snap.acks[a]).toBeGreaterThan(200); expect(snap.acks[a]).toBeLessThanOrEqual(seq); expect(snap.acks[b]).toBe(0);
});
test('old, repeated and flooding keys are ignored', () => {
  const room = createRoom(world), a = room.join('A', 'bolt')!;
  room.start(a); run(room, 3.1);
  room.input(a, 10, [GAS]); run(room, 0.5);
  const ack = room.snapshot().acks[a];
  room.input(a, 3, [GAS, GAS]); run(room, 0.1); expect(room.snapshot().acks[a]).toBe(ack);
  for (let i = 0; i < 100; i++) room.input(a, 100 + i * 100, Array(100).fill(GAS));
  run(room, 1 / 60); expect(room.snapshot().acks[a]).toBeGreaterThan(9900); // the backlog was thrown away
});
test('a player who leaves is driven by a bot; an empty room can be closed', () => {
  const room = createRoom(world), a = room.join('A', 'bolt')!, b = room.join('B', 'pod')!;
  room.start(a); run(room, 3.1); room.leave(b); run(room, 5);
  expect(room.snapshot().karts[1].state.speed).toBeGreaterThan(20); expect(room.lobby().host).toBe(a);
  room.leave(a); expect(room.empty()).toBe(true);
});
test('the server decides the finishing order and ends the race, and the host can run another', () => {
  const room = createRoom(world), a = room.join('A', 'bolt')!;
  room.start(a); run(room, 3.1);
  let seq = 0;
  for (let i = 0; i < 60 * 300 && room.snapshot().phase === 'racing'; i++) {
    if (i % 1 === 0) { const me = room.field()!.karts[0]; const keys = inputToKeys(botInput(world.track, me.state, me.index, 0)); room.input(a, seq + 1, [keys, keys]); seq += 2; }
    room.tick(1 / 60);
  }
  const snap = room.snapshot();
  expect(snap.phase).toBe('results'); expect(snap.karts[0].race.finished).toBe(true);
  expect([...snap.order].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(room.start(a)).toBe(true); expect(room.snapshot().phase).toBe('countdown'); expect(room.snapshot().karts[0].race.laps).toEqual([]);
}, 120_000);
test('a room everyone has left goes back to waiting, so new players can join', () => {
  const room = createRoom(world), a = room.join('A', 'bolt')!;
  room.start(a); run(room, 4); room.leave(a);
  expect([room.lobby().phase, room.field()]).toEqual(['lobby', null]);
  expect(room.join('B', 'pod')).not.toBeNull();
});
test('the host sets laps and bots between races; others cannot', () => {
  const room = createRoom(world), a = room.join('A', 'bolt')!, b = room.join('B', 'pod')!;
  expect(room.configure(b, { laps: 1, bots: false, items: false, teams: false })).toBe(false);
  expect(room.configure(a, { laps: 1, bots: false, items: false, teams: false })).toBe(true);
  expect(room.lobby().settings).toEqual({ laps: 1, bots: false, items: false, teams: false });
  room.start(a); expect(room.snapshot().karts.length).toBe(2); expect(room.snapshot().karts[0].race.total).toBe(1);
  run(room, 4); expect(room.configure(a, { laps: 5, bots: true, items: true, teams: false })).toBe(false);
});
test('people score by place after each race, and the scores add up', () => {
  const room = createRoom(world), a = room.join('A', 'bolt')!, b = room.join('B', 'pod')!;
  room.configure(a, { laps: 1, bots: false, items: false, teams: false });
  for (let race = 1; race <= 2; race++) {
    room.start(a); run(room, 3.1);
    let seqA = 0, seqB = 0;
    for (let i = 0; i < 60 * 200 && room.snapshot().phase === 'racing'; i++) {
      room.field()!.karts.forEach((k, n) => {
        const keys = inputToKeys(botInput(world.track, k.state, k.index, n ? -3 : 3));
        // the second player dawdles
        if (n === 0) { room.input(a, seqA + 1, [keys, keys]); seqA += 2; }
        else { const slow = i % 3 ? keys : keys & ~1; room.input(b, seqB + 1, [slow, keys & ~1]); seqB += 2; }
      });
      room.tick(1 / 60);
    }
    expect(room.lobby().players.map((p) => p.score)).toEqual([10 * race, 8 * race]);
  }
}, 120_000);
