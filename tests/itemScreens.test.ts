// @vitest-environment jsdom
import { PerspectiveCamera, type InstancedMesh, Matrix4 } from 'three';
import { WORLD_SEED } from '../src/config';
import { createDrive } from '../src/drive/session';
import { NO_DRIFT } from '../src/drive/drift';
import { startRace } from '../src/drive/race';
import { createRaceHud } from '../src/viewer/raceHud';
import { raceView } from '../src/viewer/raceView';
import { createRaceWorld } from '../src/net/raceWorld';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { buildWater } from '../src/terrain/water';

const { track } = createRaceWorld(), water = buildWater(WORLD_SEED), heights = buildHeightField(buildRoadField(track), WORLD_SEED, water);
const lit = (m: InstancedMesh) => { const x = new Matrix4(); let n = 0; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, x); if (x.determinant() !== 0) n++; } return n; };

test('boxes are drawn when powers are on; shields and stone show round their karts', () => {
  const d = createDrive(track, heights, water, { bots: 7 }), camera = new PerspectiveCamera(); d.enter(camera);
  const mesh = (n: string) => d.powers.getObjectByName(n) as InstancedMesh;
  d.tick(1 / 60, { throttle: false, brake: false, steer: 0 }, camera); expect(lit(mesh('boxes'))).toBe(0);
  d.rules.items = true; d.restart(); d.tick(1 / 60, { throttle: false, brake: false, steer: 0 }, camera);
  expect(lit(mesh('boxes'))).toBe(12);
  d.karts[0].state; d.field.karts[0].shield = 5; d.field.karts[2].stone = 1; d.field.karts[3].slowed = 1;
  d.tick(1 / 60, { throttle: false, brake: false, steer: 0 }, camera);
  expect([lit(mesh('shields')), lit(mesh('stones')), lit(mesh('zaps'))]).toEqual([1, 1, 1]);
  d.leave(); expect(d.powers.visible).toBe(false);
});
test('the race screen shows your power, your team and the team result', () => {
  document.body.innerHTML = '<div id="race"></div>';
  const root = document.getElementById('race')!, hud = createRaceHud(root), $ = (n: string) => root.querySelector<HTMLElement>(`[data-race="${n}"]`)!;
  const done = (time: number) => ({ ...startRace(0, 1000), started: true, finished: true, time, progress: 3000, laps: [time] });
  const karts = [{ name: 'A', race: done(60), team: 0 }, { name: 'B', race: done(61), team: 1 }];
  const kart = { ...NO_DRIFT, speed: 0, power: 'bolt' as const, team: 0 };
  hud.update(raceView(startRace(0, 1000), kart, null, karts.map((k) => ({ ...k, race: startRace(0, 1000) }))));
  expect([$('item').hidden, $('item').textContent]).toEqual([false, 'Zeus’ BoltE']);
  expect($('place').textContent).toContain('Gods');
  hud.update(raceView(karts[0].race, { ...kart, power: undefined }, null, karts));
  expect($('item').hidden).toBe(true); expect($('teams').textContent).toBe('Gods win 10 – 8');
});
