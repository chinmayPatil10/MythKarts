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
