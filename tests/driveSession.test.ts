import { PerspectiveCamera, Vector3 } from 'three';
import { WORLD_SEED } from '../src/config';
import type { DriveInput } from '../src/drive/input';
import { createDrive } from '../src/drive/session';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { buildWater } from '../src/terrain/water';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';

const track = buildTrack(OLYMPUS_POINTS), water = buildWater(WORLD_SEED), heights = buildHeightField(buildRoadField(track), WORLD_SEED, water);
const gas: DriveInput = { throttle: true, brake: false, steer: 0 };

/** Steers for a point 22 m ahead on the centre line, with the gas held. */
const autodrive = (d: ReturnType<typeof createDrive>): DriveInput => {
  const index = track.nearestIndex(d.state.x, d.state.z);
  const aim = track.pointAt(track.samples[index].dist + 22), want = Math.atan2(aim.x - d.state.x, aim.z - d.state.z);
  const off = Math.atan2(Math.sin(want - d.state.heading), Math.cos(want - d.state.heading));
  return { ...gas, steer: off > 0.03 ? 1 : off < -0.03 ? -1 : 0 };
};

test('a scripted lap stays on the road and takes 55 to 80 s', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  let index = track.nearestIndex(d.state.x, d.state.z), travelled = 0, time = 0;
  while (travelled < track.length && time < 120) {
    d.tick(1 / 60, autodrive(d), camera); time += 1 / 60;
    const next = track.nearestIndex(d.state.x, d.state.z, index);
    travelled += ((next - index + track.samples.length * 1.5) % track.samples.length - track.samples.length / 2) * (track.length / track.samples.length);
    index = next;
    expect(Math.abs(d.group.position.y - track.samples[index].pos.y)).toBeLessThan(0.6);
    expect(Math.abs(track.lateral(d.state.x, d.state.z, index))).toBeLessThan(10.6);
  }
  expect(d.returns).toBe(0); expect(d.hits).toBe(0); expect(time).toBeGreaterThan(55); expect(time).toBeLessThan(80);
});
test('a very slow frame moves at most a tenth of a second and stays sound', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  for (let i = 0; i < 120; i++) d.tick(1 / 60, gas, camera);
  const before = { ...d.state }; d.tick(30, gas, camera);
  expect(Math.hypot(d.state.x - before.x, d.state.z - before.z)).toBeLessThan(5); expect(Number.isFinite(d.group.quaternion.x)).toBe(true);
});
test('driving off the road ends against a wall, not back on the road, and R still works', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  for (let i = 0; i < 600; i++) d.tick(1 / 60, { ...gas, steer: i < 20 ? 0 : i < 45 ? 1 : 0 }, camera);
  expect(d.returns).toBe(0); expect(d.hits).toBeGreaterThan(0);
  d.reset(); expect(d.state.speed).toBe(0);
});
test('the kart is hidden until driving and keeps its place', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); expect(d.group.visible).toBe(false);
  d.enter(camera); for (let i = 0; i < 60; i++) d.tick(1 / 60, gas, camera); const z = d.state.z, x = d.state.x;
  d.leave(); expect(d.group.visible).toBe(false); d.enter(camera); expect([d.state.x, d.state.z]).toEqual([x, z]);
});
const drawnHeading = (d: ReturnType<typeof createDrive>) => { const f = new Vector3(0, 0, 1).applyQuaternion(d.group.quaternion); return Math.atan2(f.x, f.z); };
test('the drawn kart moves smoothly when frame times vary', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  for (let i = 0; i < 90; i++) d.tick(1 / 60, gas, camera);
  const speeds: number[] = [];
  for (let i = 0; i < 16; i++) {
    const dt = 1 / 60 + (i % 2 ? 0.003 : -0.003), before = d.group.position.clone();
    d.tick(dt, gas, camera);
    speeds.push(Math.hypot(d.group.position.x - before.x, d.group.position.z - before.z) / dt);
  }
  speeds.slice(1).forEach((v, i) => expect(Math.abs(v - speeds[i])).toBeLessThan(1));
});
test('the kart points where it steers, without a lag', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  for (let i = 0; i < 60; i++) d.tick(1 / 60, gas, camera);
  for (let i = 0; i < 20; i++) d.tick(1 / 60, { ...gas, steer: 1 }, camera);
  const off = drawnHeading(d) - d.state.heading;
  expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(0.025);
});
test('coming back to drive mode, the kart is standing still', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  for (let i = 0; i < 60; i++) d.tick(1 / 60, gas, camera);
  d.leave(); d.enter(camera);
  expect([d.state.speed, d.state.vx, d.state.vz]).toEqual([0, 0, 0]);
});
test('drifting shows effects, and R or leaving clears drift, boost and effects', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  const flames = d.group.getObjectByName('flames')!; expect(d.extras.name).toBe('sparks');
  for (let i = 0; i < 70; i++) d.tick(1 / 60, gas, camera);
  for (let i = 0; i < 25; i++) d.tick(1 / 60, { ...gas, steer: 1, drift: true }, camera);
  expect(d.state.drift).toBe(1); expect(d.group.children[0].rotation.y).toBeGreaterThan(0.2);
  for (let i = 0; i < 2; i++) d.tick(1 / 60, gas, camera);
  d.reset(); expect([d.state.drift, d.state.boost, flames.visible]).toEqual([0, 0, false]); expect(d.group.children[0].rotation.y).toBe(0);
  for (let i = 0; i < 70; i++) d.tick(1 / 60, gas, camera);
  for (let i = 0; i < 25; i++) d.tick(1 / 60, { ...gas, steer: 1, drift: true }, camera);
  expect(d.state.drift).toBe(1);
  d.leave(); expect([d.state.drift, d.state.boost]).toEqual([0, 0]); expect(d.extras.visible).toBe(false);
  d.enter(camera); expect(d.extras.visible).toBe(true);
});
test('a drift starts with a small hop', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  for (let i = 0; i < 70; i++) d.tick(1 / 60, gas, camera);
  let highest = 0;
  for (let i = 0; i < 30; i++) { d.tick(1 / 60, { ...gas, steer: 1, drift: true }, camera); highest = Math.max(highest, d.group.children[0].position.y); }
  expect(highest).toBeGreaterThan(0.4); expect(highest).toBeLessThanOrEqual(0.5); expect(d.group.children[0].position.y).toBe(0);
});
test('the kart starts 26 m before the line', () => {
  const d = createDrive(track, heights, water);
  expect(d.race.progress).toBeGreaterThan(-28); expect(d.race.progress).toBeLessThan(-24);
});
test('a scripted three-lap race finishes, and only then can start again', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  const home = [d.state.x, d.state.z];
  for (let i = 0; i < 600; i++) d.tick(1 / 60, autodrive(d), camera);
  expect(d.raceAgain()).toBe(false);
  for (let i = 0; i < 60 * 250 && !d.race.finished; i++) d.tick(1 / 60, autodrive(d), camera);
  expect(d.race.laps.length).toBe(3);
  d.race.laps.forEach((lap) => { expect(lap).toBeGreaterThan(55); expect(lap).toBeLessThan(80); });
  expect(d.raceAgain()).toBe(true);
  expect([d.state.x, d.state.z, d.state.speed]).toEqual([...home, 0]);
  expect([d.race.started, d.race.time, d.race.laps.length]).toEqual([false, 0, 0]);
}, 30000);
test('leaving drive view, R and a long frame keep the race honest', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  for (let i = 0; i < 180; i++) d.tick(1 / 60, autodrive(d), camera);
  const { time, progress } = d.race; expect(time).toBeGreaterThan(0.5);
  d.leave(); d.enter(camera); expect(d.race.time).toBe(time);
  d.reset(); d.tick(1 / 60, { ...gas, throttle: false }, camera);
  expect(Math.abs(d.race.progress - progress)).toBeLessThan(3);
  const before = d.race.time; d.tick(30, gas, camera);
  expect(d.race.time - before).toBeLessThanOrEqual(0.11);
});
test('stored boost survives R and a view change, shows flames when spent, and a new race empties it', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  const flames = d.group.getObjectByName('flames')!;
  for (let i = 0; i < 400; i++) d.tick(1 / 60, autodrive(d), camera);
  for (let i = 0; i < 40; i++) d.tick(1 / 60, { ...gas, steer: -1, drift: true }, camera);
  d.tick(1 / 60, gas, camera);
  const stored = d.state.stored; expect(stored).toBeGreaterThan(0.5); expect(flames.visible).toBe(false);
  d.reset(); expect(d.state.stored).toBe(stored);
  d.leave(); expect([d.state.stored, d.state.burning]).toEqual([stored, false]); d.enter(camera);
  d.tick(1 / 60, { ...gas, boost: true }, camera);
  expect(flames.visible).toBe(true); expect(d.state.stored).toBeLessThan(stored);
  for (let i = 0; i < 60 * 250 && !d.race.finished; i++) d.tick(1 / 60, autodrive(d), camera);
  expect(d.state.stored).toBeGreaterThan(0); d.raceAgain(); expect(d.state.stored).toBe(0);
}, 30000);
test('seven bots are drawn in their own karts, race, and hide with the player', () => {
  const d = createDrive(track, heights, water, { bots: 7 }), camera = new PerspectiveCamera(); d.enter(camera);
  expect(d.karts.length).toBe(8); expect(new Set(d.karts.map((k) => k.name)).size).toBe(8);
  expect(d.group.name).toBe('player'); expect(d.others.children.length).toBe(7); expect(d.others.visible).toBe(true);
  const before = d.others.children.map((c) => c.position.clone());
  for (let i = 0; i < 180; i++) d.tick(1 / 60, gas, camera);
  d.others.children.forEach((c, i) => expect(c.position.distanceTo(before[i])).toBeGreaterThan(10));
  expect(d.position).toBeGreaterThanOrEqual(1); expect(d.position).toBeLessThanOrEqual(8);
  d.leave(); expect(d.others.visible).toBe(false);
});
test('choosing a kart changes what the player drives, and bots take the others', () => {
  const d = createDrive(track, heights, water, { bots: 7 });
  d.choose('helios');
  expect(d.karts[0].name).toBe('Helios Chariot'); expect(new Set(d.karts.map((k) => k.name)).size).toBe(8);
});
test('during the countdown nobody moves; GO starts every clock', () => {
  const d = createDrive(track, heights, water, { bots: 7 }), camera = new PerspectiveCamera(); d.enter(camera);
  d.hold();
  const before = d.karts.map((k) => [k.state.x, k.state.z]);
  for (let i = 0; i < 180; i++) d.tick(1 / 60, gas, camera);
  expect(d.karts.map((k) => [k.state.x, k.state.z])).toEqual(before); expect(d.race.started).toBe(false);
  d.go(); expect(d.karts.every((k) => k.race.started)).toBe(true);
  d.tick(1 / 60, gas, camera); expect(d.state.speed).toBeGreaterThan(0); expect(d.race.time).toBeGreaterThan(0);
});
test('a race with the bots lasts three to four minutes', () => {
  const d = createDrive(track, heights, water, { bots: 7 }), camera = new PerspectiveCamera(); d.enter(camera); d.go();
  for (let i = 0; i < 30 * 300 && !d.race.finished; i++) d.tick(1 / 30, autodrive(d), camera);
  expect(d.race.finished).toBe(true); expect(d.race.time).toBeGreaterThan(165); expect(d.race.time).toBeLessThan(250);
  expect(d.position).toBeGreaterThanOrEqual(1);
}, 120_000);
test('a new race with the same kart keeps the same karts; changing kart releases the old ones', () => {
  const d = createDrive(track, heights, water, { bots: 7 });
  const before = d.others.children[0], mine = d.group.children[0];
  d.choose('bolt'); expect(d.others.children[0]).toBe(before); expect(d.group.children[0]).toBe(mine);
  let released = 0;
  d.others.traverse((o) => { const mesh = o as unknown as { name: string; geometry?: { addEventListener(t: string, f: () => void): void } };
    if (mesh.name === 'pool') mesh.geometry!.addEventListener('dispose', () => released++); });
  d.choose('helios'); expect(d.others.children[0]).not.toBe(before); expect(released).toBeGreaterThan(0);
});
