import type { Mesh } from 'three';
import { boltRacer } from '../src/karts/boltRacer';
import { createKart, MAX_STEER, type Kart } from '../src/karts/kart';
import { triangleCount } from '../src/karts/shapes';

const meshes = (k: Kart, name: string) => { const out: Mesh[] = []; k.group.traverse((o) => { if (o.name === name) out.push(o as Mesh); }); return out; };

test('one body, four wheels, a patch shadow and no real shadows', () => {
  const k = createKart(boltRacer);
  expect(meshes(k, 'body').length).toBe(1); expect(meshes(k, 'wheel').length).toBe(4); expect(meshes(k, 'shadow').length).toBe(1);
  k.group.traverse((o) => expect(o.castShadow).toBe(false));
});
test('far karts have no outline and fewer triangles', () => {
  const k = createKart(boltRacer), body = meshes(k, 'body')[0], far = triangleCount(body.geometry);
  expect(meshes(k, 'outline').every((o) => !o.visible)).toBe(true);
  k.setDetail(true);
  expect(triangleCount(body.geometry)).toBeGreaterThan(far); expect(meshes(k, 'outline').every((o) => o.visible)).toBe(true);
  for (const o of meshes(k, 'outline')) expect(o.geometry).toBe((o.parent as Mesh).geometry);
});
test('matching karts share geometry', () => {
  const a = createKart(boltRacer), b = createKart(boltRacer);
  expect(meshes(a, 'body')[0].geometry).toBe(meshes(b, 'body')[0].geometry);
});
test('wheels roll forwards and backwards and survive a long frame', () => {
  const k = createKart(boltRacer), w = meshes(k, 'wheel')[0];
  k.update(0.01, 10, 0); const forward = w.rotation.x; expect(forward).toBeGreaterThan(0);
  k.update(0.02, -10, 0); expect(w.rotation.x).toBeLessThan(forward);
  k.update(60, 45, 0); expect(Number.isFinite(w.rotation.x)).toBe(true); expect(Math.abs(w.rotation.x)).toBeLessThanOrEqual(Math.PI * 2);
});
test('only the front wheels steer, never past the limit', () => {
  const k = createKart(boltRacer); k.update(0.016, 0, 7);
  const turned = meshes(k, 'wheel').map((w) => w.rotation.y);
  expect(turned.filter((y) => y === MAX_STEER).length).toBe(2); expect(turned.filter((y) => y === 0).length).toBe(2);
});
test('vertices at the same place share one outline direction, so the rim has no gaps', () => {
  const k = createKart(boltRacer); k.setDetail(true);
  for (const mesh of [...meshes(k, 'body'), ...meshes(k, 'wheel')]) {
    const p = mesh.geometry.getAttribute('position'), n = mesh.geometry.getAttribute('outlineNormal');
    expect(n.count).toBe(p.count);
    const seen = new Map<string, string>();
    for (let i = 0; i < p.count; i++) {
      const at = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1000)).join();
      const dir = [n.getX(i), n.getY(i), n.getZ(i)].map((v) => v.toFixed(4)).join();
      expect(seen.get(at) ?? dir).toBe(dir); seen.set(at, dir);
      expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 3);
    }
  }
});
