import type { DriveInput } from '../src/drive/input';
import { createOnlineField } from '../src/net/online';
import { inputToKeys } from '../src/net/protocol';
import { createRaceWorld } from '../src/net/raceWorld';
import { createRoom, type Snapshot } from '../src/net/room';

const world = createRaceWorld();
const gas: DriveInput = { throttle: true, brake: false, steer: 0 };

/** A room and one player's view of it, with `delay` frames of travel each way (plus jitter). */
function session(delay: number, jitter = 0) {
  const room = createRoom(world), friend = room.join('B', 'pod')!, me = room.join('A', 'bolt')!;
  // the host is the friend, so the player under test is not kart number 0
  room.start(friend);
  const online = createOnlineField(world, me);
  const up: { at: number; seq: number; keys: number[] }[] = [], down: { at: number; snap: Snapshot }[] = [];
  let frame = 0, lastDown = 0, lastUp = 0;
  online.apply(structuredClone(room.snapshot()));
  const wobble = () => (jitter ? (frame * 7) % (jitter + 1) : 0);
  return {
    room, online, me,
    run(frames: number, input: DriveInput, friendKeys = gas) {
      for (let i = 0; i < frames; i++, frame++) {
        online.step(input, 1); online.step(input, 1);
        const out = online.take();
        if (out) up.push({ at: (lastUp = Math.max(lastUp, frame + delay + wobble())), ...out });
        while (up.length && up[0].at <= frame) { const m = up.shift()!; room.input(me, m.seq, m.keys); }
        room.input(friend, frame * 2 + 1, [inputToKeys(friendKeys), inputToKeys(friendKeys)]);
        room.tick(1 / 60);
        if (frame % 3 === 0) down.push({ at: (lastDown = Math.max(lastDown, frame + delay + wobble())), snap: structuredClone(room.snapshot()) });
        while (down.length && down[0].at <= frame) online.apply(down.shift()!.snap);
      }
    },
  };
}

test('the player is kart number 0 on their own screen', () => {
  const s = session(0);
  expect(s.online.karts.length).toBe(8); expect(s.online.cast()[0].id).toBe(s.me); expect(s.online.cast()[1].name).toBe('B');
});
test('nothing moves in the countdown; after GO your kart answers the same step, despite the delay', () => {
  const s = session(6);
  const z = s.online.karts[0].state.z; s.run(60, gas); expect(s.online.karts[0].state.z).toBe(z);
  s.run(150, { ...gas, throttle: false });
  const before = s.online.karts[0].state.speed; s.online.step(gas, 1);
  expect(s.online.karts[0].state.speed).toBeGreaterThan(before);
});
test('your kart agrees with the server once it has caught up, with a 100 ms delay each way', () => {
  const s = session(6);
  s.run(200, gas); s.run(300, gas);
  s.run(120, { throttle: false, brake: true, steer: 0 });
  const mine = s.online.karts[0].state, served = s.room.field()!.karts[1].state;
  expect(Math.hypot(mine.x - served.x, mine.z - served.z)).toBeLessThan(1.5);
});
test.each([0, 6, 8])('other karts move smoothly (jitter %i frames)', (jitter) => {
  const s = session(6, jitter);
  s.run(260, gas);
  let last = { ...s.online.karts[1].state }, worst = 0, total = 0;
  for (let i = 0; i < 240; i++) {
    s.run(1, gas);
    const now = s.online.karts[1].state, moved = Math.hypot(now.x - last.x, now.z - last.z);
    worst = Math.max(worst, moved); total += moved; last = { ...now };
  }
  expect(total).toBeGreaterThan(80); // it is driving
  expect(worst).toBeLessThan(2.6); // under about twice a frame's travel at top speed
});
test('laps and places come from the server', () => {
  const s = session(3); s.run(400, gas);
  expect(s.online.karts[1].race.started).toBe(true);
  expect(s.online.karts[1].race.progress).toBeGreaterThan(s.online.karts[0].race.progress - 200);
  expect(s.online.phase()).toBe('racing');
});
test('R is carried to the server', () => {
  const s = session(2); s.run(300, gas);
  s.online.putBack(0); s.run(30, { ...gas, throttle: false });
  expect(Math.abs(s.room.field()!.karts[1].state.speed)).toBeLessThan(1); expect(Math.abs(s.online.karts[0].state.speed)).toBeLessThan(1);
});
test('someone who joins between races does not take over another kart', () => {
  const room = createRoom(world), a = room.join('A', 'bolt')!;
  room.start(a);
  const late = createOnlineField(world, 99);
  late.apply(structuredClone(room.snapshot()));
  expect(late.karts.length).toBe(0); expect(late.phase()).toBe('lobby');
});
