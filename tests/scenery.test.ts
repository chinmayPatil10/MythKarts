import { type InstancedMesh, Scene, Vector3 } from 'three';
import { WORLD_SEED } from '../src/config';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { buildWater } from '../src/terrain/water';
import { createProps } from '../src/scenery/props';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';
import { roadMarkings } from '../src/track/roadMesh';

const track = buildTrack(OLYMPUS_POINTS), water = buildWater(WORLD_SEED), road = buildRoadField(track), h = buildHeightField(road, WORLD_SEED, water);
const props = createProps(track, h, road, WORLD_SEED);
const scene = new Scene().add(props);
const mesh = (name: string) => scene.getObjectByName(name) as InstancedMesh;

test('there are pines and round trees, each with trunks and its own shade', () => {
  const pines = mesh('tree-leaves'), round = mesh('tree-round');
  expect(pines.count).toBeGreaterThan(600); expect(round.count).toBeGreaterThan(300);
  expect(mesh('tree-trunks').count).toBe(pines.count + round.count);
  for (const m of [pines, round]) expect(m.instanceColor).not.toBeNull();
  const triangles = (m: InstancedMesh) => m.geometry.getAttribute('position').count / 3;
  expect(triangles(pines)).toBeLessThanOrEqual(60); expect(triangles(round)).toBeLessThanOrEqual(80);
});
test('rocks are uneven boulders', () => {
  const g = mesh('rocks').geometry, p = g.getAttribute('position'), v = new Vector3(), radii: number[] = [];
  for (let i = 0; i < p.count; i++) radii.push(v.fromBufferAttribute(p, i).length());
  expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(0.3);
  expect(p.count / 3).toBeLessThanOrEqual(80); expect(Math.max(...radii)).toBeLessThan(1.4);
  // no cracks: corners shared by faces stay together
  const places = new Map<string, number>();
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((n) => n.toFixed(4)).join(); places.set(k, (places.get(k) ?? 0) + 1); }
  expect(Math.min(...places.values())).toBeGreaterThanOrEqual(4);
});
test('road cuts are gentle', () => {
  const rises: number[] = [];
  for (let i = 0; i < track.samples.length; i += 3) {
    const s = track.samples[i];
    if (water.sdf(s.pos.x, s.pos.z) < 60) continue;
    for (const side of [1, -1]) rises.push(Math.abs(h.heightAt(s.pos.x + s.normal.x * 30 * side, s.pos.z + s.normal.z * 30 * side) - s.pos.y) / 19);
  }
  rises.sort((a, b) => a - b);
  expect(rises[Math.floor(rises.length * 0.95)]).toBeLessThan(0.8);
});
test('the lake shore wanders', () => {
  const radii = Array.from({ length: 90 }, (_, k) => {
    const a = (k / 90) * Math.PI * 2;
    for (let r = 60; r < 240; r++) if (water.sdf(40 + Math.cos(a) * r, 300 + Math.sin(a) * r) > 0) return r;
    return 240;
  }).filter((r) => r < 185); // leaving out where the river flows in
  const mean = radii.reduce((a, b) => a + b) / radii.length;
  expect(Math.sqrt(radii.reduce((a, r) => a + (r - mean) ** 2, 0) / radii.length)).toBeGreaterThan(7.5);
});
test('the road has edge lines and two worn tracks', () => {
  const marks = roadMarkings(128);
  expect(marks.lines.length).toBe(2);
  expect(marks.lines[0].x).toBeLessThan(10); expect(marks.lines[1].x + marks.lines[1].width).toBeGreaterThan(118);
  expect(marks.worn.length).toBe(2); for (const w of marks.worn) expect(w.x).toBeGreaterThan(7.5);
});
