import { type DirectionalLight, type InstancedMesh, Scene } from 'three';
import { createQuality, QUALITY } from '../src/platform/quality';
import { buildWorld } from '../src/world/world';

/** Feeds `seconds` of frames `ms` long and returns the steps taken. */
const feed = (q: ReturnType<typeof createQuality>, ms: number, seconds: number) => {
  const changes: number[] = [];
  for (let t = 0; t < seconds * 1000; t += ms) { const step = q.frame(ms); if (step !== null) changes.push(step); }
  return changes;
};

test('six steps, each no better than the one before', () => {
  expect(QUALITY.length).toBe(6);
  QUALITY.slice(1).forEach((q, i) => { expect(q.ratio).toBeLessThanOrEqual(QUALITY[i].ratio); expect(q.shadows).toBeLessThanOrEqual(QUALITY[i].shadows); });
});
test('slow frames step down one at a time, to the last step', () => {
  const q = createQuality();
  expect(feed(q, 50, 3)).toEqual([]); // the first seconds are not counted
  expect(feed(q, 50, 2.1)).toEqual([1]);
  expect(feed(q, 50, 20)).toEqual([2, 3, 4, 5]); expect(q.step()).toBe(5);
});
test('30 FPS and a little better holds the step', () => {
  const q = createQuality();
  expect(feed(q, 30, 30)).toEqual([]); expect(feed(q, 25, 30)).toEqual([]);
});
test('fast frames step up after ten seconds, but not straight back to a step that was too slow', () => {
  const q = createQuality();
  feed(q, 50, 5.2); expect(q.step()).toBe(1);
  expect(feed(q, 16.7, 30)).toEqual([]); // step 0 has just failed
  expect(feed(q, 16.7, 45)).toEqual([0]);
});
test('a stall or a hidden tab does not count', () => {
  const q = createQuality(); feed(q, 16.7, 4);
  for (let i = 0; i < 50; i++) expect(q.frame(1000)).toBeNull();
  expect(q.step()).toBe(0);
});
test('the world applies shadow quality', () => {
  const scene = new Scene(), world = buildWorld(scene);
  const sun = scene.children.find((c) => (c as DirectionalLight).isDirectionalLight) as DirectionalLight;
  const trees = scene.getObjectByName('tree-leaves') as InstancedMesh;
  world.setShadows(1024, false); expect([sun.castShadow, sun.shadow.mapSize.x, trees.castShadow]).toEqual([true, 1024, false]);
  world.setShadows(0, false); expect(sun.castShadow).toBe(false);
  world.setShadows(2048, true); expect([sun.castShadow, sun.shadow.mapSize.x, trees.castShadow]).toEqual([true, 2048, true]);
});
test('a very slow machine still steps down', () => {
  const q = createQuality();
  expect(feed(q, 400, 12).length).toBeGreaterThan(1);
});
