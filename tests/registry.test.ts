import { createRaceWorld } from '../src/net/raceWorld';
import { createRegistry } from '../src/net/registry';

const world = createRaceWorld();
const make = () => createRegistry(world, () => 0.42);
const run = (r: ReturnType<typeof make>, seconds: number) => { for (let i = 0; i < Math.round(seconds * 20); i++) r.tick(0.05); };

test('a created lobby has a code that others join by, in any letter case', () => {
  const r = make(), a = r.join('A', 'bolt', 'new')!;
  expect(a.code).toMatch(/^[A-Z]+-\d{4}$/);
  const b = r.join('B', 'pod', a.code.toLowerCase())!;
  expect(b.code).toBe(a.code); expect(a.room.lobby().players.length).toBe(2); expect(a.room.lobby().public).toBe(false);
  expect(r.join('C', 'pod', 'NOPE-0000')).toBeNull();
});
test('codes never collide, and rooms are limited', () => {
  const r = make(), codes = new Set<string>();
  for (let i = 0; i < 200; i++) codes.add(r.join(`p${i}`, 'bolt', 'new')!.code);
  expect(codes.size).toBe(200); expect(r.join('one more', 'bolt', 'new')).toBeNull();
});
test('quick play shares a public room, starts by itself, and opens another while one races', () => {
  const r = make(), a = r.join('A', 'bolt', 'quick')!, b = r.join('B', 'pod', 'quick')!;
  expect(b.code).toBe(a.code); expect(a.room.lobby().public).toBe(true);
  run(r, 9); expect(a.room.lobby().phase).toBe('lobby');
  run(r, 1.5); expect(a.room.lobby().phase).toBe('countdown');
  expect(r.join('C', 'pod', 'quick')!.code).not.toBe(a.code);
});
test('a private room waits for its host', () => {
  const r = make(), a = r.join('A', 'bolt', 'new')!;
  run(r, 60); expect(a.room.lobby().phase).toBe('lobby');
});
test('empty public rooms close at once; empty private ones after twelve hours', () => {
  const r = make(), p = r.join('A', 'bolt', 'new')!, q = r.join('B', 'pod', 'quick')!;
  r.leave(p.code, p.id); r.leave(q.code, q.id); r.tick(0.05);
  expect([r.room(p.code) !== undefined, r.room(q.code) !== undefined]).toEqual([true, false]);
  r.tick(12 * 3600 + 1); expect(r.room(p.code)).toBeUndefined();
});
