import { PerspectiveCamera, Vector3 } from 'three';
import { createShowcase } from '../src/karts/showcase';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';
import { alternatingCost, frameCost } from '../src/viewer/frameCost';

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
test('the kart cost is the median of alternating rounds, so one slow patch does not count', () => {
  const order: string[] = [];
  const without = [20, 20, 90, 20, 20], withKarts = [22, 22, 22, 22, 22];
  let a = 0, b = 0;
  const cost = alternatingCost(() => { order.push('a'); return without[a++]; }, () => { order.push('b'); return withKarts[b++]; }, 5);
  expect(cost).toEqual({ without: 20, with: 22, difference: 2 });
  expect(order.join('')).toBe('abbaabbaab');
});
test.each([0.5, 0.6, 1, 1.6])('every kart fits the picture at aspect %s', (aspect) => {
  const s = createShowcase(track), camera = new PerspectiveCamera(70, aspect, 0.5, 4000);
  for (const n of [1, 8] as const) {
    s.setCount(n);
    for (let step = 0; step < 40; step++) {
      s.tick(n === 1 ? 0.5 : 0.016, camera); camera.updateMatrixWorld();
      for (const kart of s.group.children) for (const x of [-1.72, 1.72]) {
        const corner = new Vector3(x, 0.7, 0).applyQuaternion(kart.quaternion).add(kart.position).project(camera);
        expect(Math.abs(corner.x)).toBeLessThanOrEqual(1);
      }
    }
  }
  let outlines = 0;
  s.group.traverse((o) => { if (o.name === 'outline' && o.visible) outlines++; });
  expect(outlines).toBeGreaterThan(0);
});
test('the eight karts are eight different designs, and the single kart steps through all twelve', () => {
  const s = createShowcase(track);
  s.setCount(8); expect(new Set(s.names()).size).toBe(8);
  s.setCount(1);
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) { seen.add(s.names()[0]); s.next(); expect(s.group.children.length).toBe(1); }
  expect(seen.size).toBe(12);
});
