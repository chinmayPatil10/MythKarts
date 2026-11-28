import { PerspectiveCamera, Vector3 } from 'three';
import { createChaseCamera } from '../src/drive/camera';
import { DEFAULT_SETTINGS } from '../src/drive/input';

const flat = { heightAt: () => -3, slopeAt: () => 0 };
const target = (z: number, speed = 0, heading = 0) => ({ position: new Vector3(0, 20, z), heading, speed });

test('snaps 14 m behind and 5.1 m above, looking ahead', () => {
  const c = new PerspectiveCamera(), cam = createChaseCamera(flat);
  cam.update(c, target(100), DEFAULT_SETTINGS, 0.016, true);
  expect(c.position.z).toBeCloseTo(86, 5); expect(c.position.y).toBeCloseTo(25.1, 5); expect(c.position.x).toBeCloseTo(0, 5);
  const look = c.getWorldDirection(new Vector3()); expect(look.z).toBeGreaterThan(0.9); expect(look.y).toBeLessThan(0);
});
test('view widens with speed', () => {
  const c = new PerspectiveCamera(), cam = createChaseCamera(flat);
  cam.update(c, target(0, 0), DEFAULT_SETTINGS, 0.016, true); expect(c.fov).toBeCloseTo(68, 5);
  cam.update(c, target(0, 56), DEFAULT_SETTINGS, 0.016, true); expect(c.fov).toBeCloseTo(82, 5);
});
test('follows with a lag and turns the short way round', () => {
  const c = new PerspectiveCamera(), cam = createChaseCamera(flat);
  cam.update(c, target(0, 0, 3.1), DEFAULT_SETTINGS, 0.016, true); const before = c.position.clone();
  cam.update(c, target(0, 0, -3.1), DEFAULT_SETTINGS, 0.016); expect(c.position.distanceTo(before)).toBeLessThan(1);
});
test('never goes into the ground', () => {
  const c = new PerspectiveCamera(), cam = createChaseCamera({ heightAt: () => 100, slopeAt: () => 0 });
  cam.update(c, target(0), DEFAULT_SETTINGS, 0.016, true); expect(c.position.y).toBeCloseTo(101.5, 5);
});
test('at full speed the camera trails further back, as in the driving test', () => {
  const c = new PerspectiveCamera(), cam = createChaseCamera(flat);
  cam.update(c, target(0, 45), DEFAULT_SETTINGS, 0, true);
  let z = 0;
  for (let i = 0; i < 180; i++) { z += 45 / 60; cam.update(c, target(z, 45), DEFAULT_SETTINGS, 1 / 60); }
  expect(z - c.position.z).toBeGreaterThan(18); expect(z - c.position.z).toBeLessThan(20);
});
test('a boost widens the view 6° more', () => {
  const c = new PerspectiveCamera(), cam = createChaseCamera(flat);
  cam.update(c, { ...target(0, 56), boosting: true }, DEFAULT_SETTINGS, 0.016, true); expect(c.fov).toBeCloseTo(88, 5);
  cam.update(c, target(0, 56), DEFAULT_SETTINGS, 2); expect(c.fov).toBeCloseTo(82, 1);
});
