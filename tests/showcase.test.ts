import { PerspectiveCamera } from 'three';
import { createShowcase } from '../src/karts/showcase';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';
import { frameCost } from '../src/viewer/frameCost';

test('frameCost averages the timed draws and ignores warm-up', () => {
  let t = 0, n = 0;
  const ms = frameCost(() => { n++; t += n <= 2 ? 100 : 5; }, 10, () => t);
  expect(ms).toBeCloseTo(5, 5); expect(n).toBe(12);
});
const track = buildTrack(OLYMPUS_POINTS);
test('shows the number asked and at most two close', () => {
  const s = createShowcase(track), camera = new PerspectiveCamera();
  for (const n of [1, 8, 0, 8] as const) { s.setCount(n); s.tick(0.016, camera); expect(s.group.children.length).toBe(n); expect(s.count).toBe(n); }
  let outlines = 0;
  s.group.traverse((o) => { if (o.name === 'outline' && o.visible) outlines++; });
  expect(outlines).toBeGreaterThan(0); expect(outlines).toBeLessThanOrEqual(2 * 5);
});
test('leaves the camera alone when hidden', () => {
  const s = createShowcase(track), camera = new PerspectiveCamera();
  camera.position.set(1, 2, 3); s.tick(0.016, camera);
  expect(camera.position.toArray()).toEqual([1, 2, 3]);
});
