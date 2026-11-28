import { Group, Matrix4 } from 'three';
import { NO_DRIFT } from '../src/drive/drift';
import { boostMeter, createEffects, sparkColour } from '../src/drive/effects';
import { createBoostPads } from '../src/track/boostPads';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';
import { speedLineOpacity } from '../src/viewer/speedLines';

const track = buildTrack(OLYMPUS_POINTS);
test('spark colours by level', () => expect([0, 0.8, 1.5, 2.5].map(sparkColour)).toEqual([0xdddddd, 0x5cc8ff, 0xff9f1c, 0xff4fd8]));
test('sparks only while drifting, flames only while boosting, clear removes both', () => {
  const e = createEffects(), kart = new Group(), idle = { ...NO_DRIFT, speed: 30 };
  const lit = () => { const m = new Matrix4(); let n = 0; for (let i = 0; i < e.sparks.count; i++) { e.sparks.getMatrixAt(i, m); if (m.determinant() !== 0) n++; } return n; };
  e.update(0.016, kart, idle); expect(lit()).toBe(0); expect(e.flames.visible).toBe(false);
  e.update(0.016, kart, { ...idle, drift: 1, charge: 1 }); expect(lit()).toBeGreaterThan(0);
  e.update(0.016, kart, { ...idle, boost: 1 }); expect(e.flames.visible).toBe(true);
  e.clear(); expect(lit()).toBe(0); expect(e.flames.visible).toBe(false);
  for (let i = 0; i < 200; i++) e.update(0.016, kart, { ...idle, drift: 1 });
  expect(e.sparks.count).toBe(80);
  for (let i = 0; i < 40; i++) e.update(0.016, kart, idle);
  expect(lit()).toBe(0);
});
test('meter and speed lines', () => {
  expect(boostMeter(NO_DRIFT).value).toBe(0); expect(boostMeter({ ...NO_DRIFT, drift: 1, charge: 1.2 }).value).toBeCloseTo(0.5, 5);
  expect(boostMeter({ ...NO_DRIFT, boost: 0.2 })).toEqual({ value: 1, colour: 0xff9f1c });
  expect(speedLineOpacity(30, false)).toBe(0); expect(speedLineOpacity(45, false)).toBeCloseTo(0.2, 5); expect(speedLineOpacity(10, true)).toBe(0.55);
});
test('pads are one mesh lying on the road', () => {
  const m = createBoostPads(track);
  expect(m.name).toBe('boost-pads');
  const p = m.geometry.getAttribute('position');
  expect(p.count).toBeGreaterThan(100);
  for (let k = 0; k < p.count; k++) {
    const i = track.nearestIndex(p.getX(k), p.getZ(k)), s = track.samples[i];
    expect(Math.abs(track.lateral(p.getX(k), p.getZ(k), i))).toBeLessThanOrEqual(3.51);
    expect(Math.abs(p.getY(k) - s.pos.y)).toBeLessThan(0.6);
  }
});
test('sparks come at the same rate whatever the frame rate', () => {
  const alive = (fps: number) => {
    const e = createEffects(), kart = new Group(), m = new Matrix4();
    for (let i = 0; i < fps; i++) e.update(1 / fps, kart, { ...NO_DRIFT, drift: 1, speed: 30 });
    let n = 0;
    for (let i = 0; i < e.sparks.count; i++) { e.sparks.getMatrixAt(i, m); if (m.determinant() !== 0) n++; }
    return n;
  };
  const at60 = alive(60);
  expect(at60).toBeGreaterThan(35); expect(at60).toBeLessThan(50);
  for (const fps of [30, 144]) expect(Math.abs(alive(fps) - at60)).toBeLessThanOrEqual(5);
});
