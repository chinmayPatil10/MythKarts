import { WATER_LEVEL, WORLD_SEED } from '../src/config';
import { createGround } from '../src/drive/ground';
import type { DriveInput } from '../src/drive/input';
import { createLimits } from '../src/drive/limits';
import { createDriveStep, type Footing } from '../src/drive/step';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { buildWater } from '../src/terrain/water';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';

const track = buildTrack(OLYMPUS_POINTS), water = buildWater(WORLD_SEED), heights = buildHeightField(buildRoadField(track), WORLD_SEED, water);
const ground = createGround(track, heights, water), limits = createLimits(track, water), step = createDriveStep(track, ground, limits), n = track.samples.length;
const gas: DriveInput = { throttle: true, brake: false, steer: 0 };

test('driving hard into walls all round the lap: never past a limit, never wet, never stuck', () => {
  // every 47th sample, plus the ones either side of the start arch and the bridge
  const starts = [...Array.from({ length: Math.ceil(n / 47) }, (_, k) => k * 47), n - 20, n - 6, 4, 22, 66];
  for (const i of starts) for (const angle of [1.57, -1.57, 0.5, -0.5]) {
    const s = track.samples[i];
    let f: Footing = { state: { ...ground.returnPose(i), heading: Math.atan2(s.tangent.x, s.tangent.z) + angle, speed: 45 }, index: i, touching: false };
    for (let k = 0; k < 360; k++) {
      const next = step(f, gas, 1);
      expect(next.returned).toBe(false);
      expect(Math.abs(track.lateral(next.state.x, next.state.z, next.index))).toBeLessThan(limits.limitAt(next.state.x, next.state.z, next.index) + 0.15);
      expect(ground.surface(next.state.x, next.state.z, next.index).y).toBeGreaterThan(WATER_LEVEL);
      expect(Math.hypot(next.state.x - f.state.x, next.state.z - f.state.z)).toBeLessThan(1);
      f = next;
    }
    expect(f.state.speed).toBeGreaterThan(5);
  }
}, 60_000);
test('reversing into walls never traps the kart either', () => {
  const back: DriveInput = { throttle: false, brake: true, steer: 0 };
  for (let i = 0; i < n; i += 101) {
    const s = track.samples[i];
    let f: Footing = { state: { ...ground.returnPose(i), heading: Math.atan2(s.tangent.x, s.tangent.z) + 1.57 }, index: i, touching: false };
    for (let k = 0; k < 960; k++) f = step(f, back, 1);
    expect(f.state.speed).toBeLessThan(-5);
  }
});
test('off the road the kart is held to half speed', () => {
  const i = 600, s = track.samples[i];
  let f: Footing = { state: { ...ground.returnPose(i), x: s.pos.x + s.normal.x * 16, z: s.pos.z + s.normal.z * 16, speed: 45 }, index: i, touching: false };
  for (let k = 0; k < 120; k++) f = step(f, gas, 0);
  expect(f.state.speed).toBeLessThan(23);
});
test('a narrowing wall is a real wall: it costs some speed and never shoves the kart sideways', () => {
  // two runs into the start arch and one back into the bridge funnel, each starting inside the walls
  for (const [from, side] of [[n - 24, 1], [n - 24, -1], [88, 1]] as const) {
    const s = track.samples[from], heading = Math.atan2(s.tangent.x, s.tangent.z) + (from > n / 2 ? 0 : Math.PI);
    let f: Footing = { state: { ...ground.returnPose(from), x: s.pos.x + s.normal.x * 19 * side, z: s.pos.z + s.normal.z * 19 * side, heading,
      speed: 22.5, vx: Math.sin(heading) * 22.5, vz: Math.cos(heading) * 22.5 }, index: from, touching: false };
    let hits = 0;
    for (let k = 0; k < 150; k++) {
      const next = step(f, gas, 0);
      const inward = Math.abs(track.lateral(f.state.x, f.state.z, next.index)) - Math.abs(track.lateral(next.state.x, next.state.z, next.index));
      expect(inward * 120).toBeLessThan(14);
      if (next.hit) { hits++; expect(next.state.speed).toBeLessThan(f.state.speed - 1); }
      f = next;
    }
    expect(hits).toBeGreaterThan(0);
  }
});
