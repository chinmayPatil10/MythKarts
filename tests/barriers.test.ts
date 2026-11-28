import { InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { WORLD_SEED } from '../src/config';
import { createLimits } from '../src/drive/limits';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { buildWater } from '../src/terrain/water';
import { cornerSide, createBarriers } from '../src/track/barriers';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';

const track = buildTrack(OLYMPUS_POINTS), water = buildWater(WORLD_SEED), heights = buildHeightField(buildRoadField(track), WORLD_SEED, water);
const limits = createLimits(track, water), n = track.samples.length;

test('corner sides: only tight corners, on the outside', () => {
  const tight = track.samples.map((_, i) => cornerSide(track, i)).filter((s) => s !== 0);
  expect(tight.length).toBeGreaterThan(15); expect(tight.length).toBeLessThan(120);
  const i = track.samples.findIndex((_, k) => cornerSide(track, k) !== 0);
  const turn = track.samples[(i + 5) % n].tangent.clone().sub(track.samples[(i - 5 + n) % n].tangent);
  expect(Math.sign(turn.dot(track.samples[i].normal))).toBe(-cornerSide(track, i));
});
test('two draw calls, every piece beyond the wall', () => {
  const g = createBarriers(track, heights, limits);
  expect(g.children.map((c) => c.name).sort()).toEqual(['approach-fence', 'tyre-stacks']);
  const stacks = g.getObjectByName('tyre-stacks') as InstancedMesh, m = new Matrix4(), p = new Vector3();
  expect(stacks.count).toBeGreaterThan(15);
  for (let k = 0; k < stacks.count; k++) {
    stacks.getMatrixAt(k, m); p.setFromMatrixPosition(m);
    const i = track.nearestIndex(p.x, p.z);
    expect(Math.abs(track.lateral(p.x, p.z, i))).toBeGreaterThan(limits.line(i));
  }
  const f = (g.getObjectByName('approach-fence') as Mesh).geometry.getAttribute('position');
  expect(f.count).toBeGreaterThan(500);
  for (let k = 0; k < f.count; k++) {
    const i = track.nearestIndex(f.getX(k), f.getZ(k));
    expect(Math.abs(track.lateral(f.getX(k), f.getZ(k), i))).toBeGreaterThan(limits.line(i) - 0.4);
  }
});
const instancesOf = (g: ReturnType<typeof createBarriers>) => {
  const stacks = g.getObjectByName('tyre-stacks') as InstancedMesh, m = new Matrix4();
  return Array.from({ length: stacks.count }, (_, k) => { stacks.getMatrixAt(k, m); return new Vector3().setFromMatrixPosition(m); });
};
/** True when a fence vertex is within 1 m (on the map) of the fence line beside sample `i`. */
const fenced = (g: ReturnType<typeof createBarriers>, i: number, side: number, line: number) => {
  const s = track.samples[i], x = s.pos.x + s.normal.x * side * (line + 0.25), z = s.pos.z + s.normal.z * side * (line + 0.25);
  const f = (g.getObjectByName('approach-fence') as Mesh).geometry.getAttribute('position');
  for (let k = 0; k < f.count; k++) if (Math.hypot(f.getX(k) - x, f.getZ(k) - z) < 1) return true;
  return false;
};
test('the start arch narrowing has a fence on both sides', () => {
  const g = createBarriers(track, heights, limits);
  for (const i of [n - 18, n - 10, n - 3, 0, 3, 10]) for (const side of [1, -1]) expect(fenced(g, i, side, limits.line(i))).toBe(true);
});
test('tyre stacks leave no gap along the wall', () => {
  const spots = instancesOf(createBarriers(track, heights, limits));
  const wall = (i: number, side: number) => { const s = track.samples[i], out = side * (limits.line(i) + 0.55);
    return [s.pos.x + s.normal.x * out, s.pos.z + s.normal.z * out]; };
  let checked = 0;
  for (let i = 0; i < n; i++) {
    const side = cornerSide(track, i), j = (i + 1) % n;
    if (!side || cornerSide(track, j) !== side) continue;
    const a = wall(i, side), b = wall(j, side);
    for (let t = 0; t <= 1; t += 0.1) {
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      expect(Math.min(...spots.map((p) => Math.hypot(p.x - x, p.z - z)))).toBeLessThanOrEqual(0.65); checked++;
    }
  }
  expect(checked).toBeGreaterThan(100);
});
test('the bridge fence starts from the bridge even if the arch wall matches the railings', () => {
  const sameAsRailings = { ...limits, line: (i: number) => (i === 0 ? 10.8 : limits.line(i)) };
  const g = createBarriers(track, heights, sameAsRailings), i = limits.deck.start - 5;
  for (const side of [1, -1]) expect(fenced(g, i, side, limits.line(i))).toBe(true);
});
