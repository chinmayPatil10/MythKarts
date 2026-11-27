import { PerspectiveCamera, Vector3 } from 'three';
import { buildTrack } from '../src/track/trackModel';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildRoadField } from '../src/terrain/roadField';
import { buildHeightField } from '../src/terrain/heightField';
import { tourPose, clampAboveGround, resizeViewport, FlyCamera } from '../src/viewer/cameras';
import { formatLap } from '../src/viewer/hud';
import { buildWater, bridgeSpan } from '../src/terrain/water';
import { WORLD_SEED, TOUR_SPEED, CAMERA_DISTANCE, WATER_LEVEL } from '../src/config';

const track = buildTrack(OLYMPUS_POINTS), h = buildHeightField(buildRoadField(track), WORLD_SEED);

test('tour completes one lap in 65–80 s', () => {
  const lapSec = track.length / TOUR_SPEED; expect(lapSec).toBeGreaterThanOrEqual(65); expect(lapSec).toBeLessThanOrEqual(80);
  expect(tourPose(track, h, 0).lookAt.distanceTo(tourPose(track, h, lapSec).lookAt)).toBeLessThan(1);
});
test('tour camera never dips into the ground', () => {
  for (let t = 0; t < 80; t += 0.5) { const p = tourPose(track, h, t).position; expect(p.y).toBeGreaterThan(h.heightAt(p.x, p.z) + 1.5); }
});
test('tour camera rides 14 m behind and looks ahead', () => {
  const { position, lookAt } = tourPose(track, h, 10);
  const here = track.pointAt(10 * TOUR_SPEED);
  expect(Math.hypot(position.x - here.x, position.z - here.z)).toBeGreaterThan(CAMERA_DISTANCE - 1.5);
  expect(Math.hypot(position.x - here.x, position.z - here.z)).toBeLessThan(CAMERA_DISTANCE + 0.5);
  expect(lookAt.distanceTo(track.pointAt(10 * TOUR_SPEED + 10))).toBeLessThan(2);
});
test('camera is kept above the hillside', () => {
  const p = clampAboveGround(new Vector3(0, -50, 0), h); expect(p.y).toBeCloseTo(h.heightAt(0, 0) + 2, 5);
});
test('camera already above ground is left alone', () => {
  const p = clampAboveGround(new Vector3(0, 500, 0), h); expect(p.y).toBe(500);
});
test('resize keeps the aspect ratio', () => {
  const cam = new PerspectiveCamera(70, 1), calls: number[][] = [];
  resizeViewport(cam, { setSize: (w, hh) => calls.push([w, hh]) }, 390, 844);
  expect(cam.aspect).toBeCloseTo(390 / 844, 5); expect(calls.at(-1)).toEqual([390, 844]);
  expect(cam.projectionMatrix.elements[0]).toBeCloseTo(cam.projectionMatrix.elements[5] / (390 / 844), 5);
});
test('resize ignores a zero-size window instead of making NaN', () => {
  const cam = new PerspectiveCamera(70, 1.5);
  resizeViewport(cam, { setSize: () => undefined }, 0, 0);
  expect(cam.aspect).toBe(1.5);
});
test('fly camera cannot be driven into the hillside', () => {
  const cam = new PerspectiveCamera(70, 1);
  const fly = new FlyCamera(cam, h);
  cam.position.set(0, h.heightAt(0, 0) + 3, 0);
  fly.pitch = -Math.PI / 2 + 0.01; // looking straight down
  fly.keys.add('KeyW');
  for (let i = 0; i < 60; i++) fly.step(1 / 30);
  expect(cam.position.y).toBeGreaterThanOrEqual(h.heightAt(cam.position.x, cam.position.z) + 2 - 1e-6);
});
test('fly camera moves faster with Shift', () => {
  const run = (shift: boolean) => {
    const cam = new PerspectiveCamera(70, 1); cam.position.set(0, 400, 0);
    const fly = new FlyCamera(cam, h); fly.pitch = 0; fly.keys.add('KeyW'); if (shift) fly.keys.add('ShiftLeft');
    fly.step(1); return Math.hypot(cam.position.x, cam.position.z);
  };
  expect(run(true)).toBeGreaterThan(run(false) * 2);
});
test('lap time formatting', () => {
  expect(formatLap(74.6)).toBe('1:14.60');
  expect(formatLap(5.25)).toBe('0:05.25');
});

test('camera over the lake stays above the water', () => {
  const p = clampAboveGround(new Vector3(40, -20, 300), h); expect(p.y).toBeCloseTo(WATER_LEVEL + 2, 5);
});
test('tour camera crossing the bridge rides above the railings', () => {
  const span = bridgeSpan(track, buildWater(WORLD_SEED));
  for (let d = track.samples[span.start].dist - 20; d < track.samples[span.end].dist + 20; d += 1) {
    const p = tourPose(track, h, (d + CAMERA_DISTANCE) / TOUR_SPEED).position, road = track.pointAt(d); // camera rides 14 m behind
    expect(p.y).toBeGreaterThan(road.y + 1.1 + 1);
  }
});
