import { createField } from '../src/drive/field';
import { createOnlineField } from '../src/net/online';
import { ITEM, inputToKeys, keysToInput } from '../src/net/protocol';
import { createRaceWorld } from '../src/net/raceWorld';
import { createRoom } from '../src/net/room';

const world = createRaceWorld(), idle = { throttle: false, brake: false, steer: 0 as const };

test('a race with powers: bots pick them up, use them and still finish', () => {
  const f = createField(world.track, world.ground, world.limits, 7, 1, 1, { items: true, teams: true });
  f.go();
  let got = 0, hit = 0;
  const had = new Array(8).fill(false);
  for (let k = 0; k < 120 * 200 && !f.karts.slice(1).every((x) => x.race.finished); k++) {
    f.step(idle, 1);
    f.karts.forEach((x, i) => { if (x.power && !had[i]) got++; had[i] = !!x.power; if ((x.stone ?? 0) > 0 || (x.slowed ?? 0) > 0) hit++; });
  }
  expect(f.karts.slice(1).every((x) => x.race.finished)).toBe(true);
  expect(got).toBeGreaterThan(8); expect(hit).toBeGreaterThan(0);
  expect(f.karts.map((x) => x.team)).toEqual([0, 1, 0, 1, 0, 1, 0, 1]);
  f.restart(); expect(f.karts.some((x) => x.power)).toBe(false); expect(f.karts[1].team).toBe(1);
}, 120_000);
test('without powers there are no boxes to take', () => {
  const f = createField(world.track, world.ground, world.limits, 1); f.go();
  for (let k = 0; k < 120 * 80; k++) f.step(idle, 1);
  expect(f.karts.some((x) => x.power)).toBe(false); expect(f.boxes()).toEqual([]);
});
test('online: the item key travels, and powers, boxes and teams come from the server', () => {
  expect(keysToInput(inputToKeys({ ...idle, item: true })).item).toBe(true); expect(inputToKeys({ ...idle, item: true })).toBe(ITEM);
  const room = createRoom(world), a = room.join('A', 'bolt')!;
  expect(room.configure(a, { laps: 1, bots: true, items: true, teams: true })).toBe(true);
  room.start(a);
  for (let i = 0; i < 200; i++) room.tick(1 / 60);
  room.field()!.karts[0].power = 'sandals';
  room.input(a, 1, [ITEM]); room.tick(1 / 60);
  expect(room.field()!.karts[0].power).toBeUndefined(); expect(room.field()!.karts[0].state.boost).toBeGreaterThan(1.5);
  const online = createOnlineField(world, a); online.apply(structuredClone(room.snapshot()));
  expect(online.boxes().length).toBe(12); expect(online.karts[1].team).toBe(1);
});
