import { buildTrack } from '../src/track/trackModel';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildRoadField } from '../src/terrain/roadField';
import { mulberry32 } from '../src/core/random';
import { TERRAIN_CENTER, TERRAIN_SIZE } from '../src/config';

const track = buildTrack(OLYMPUS_POINTS), field = buildRoadField(track);
const rng = mulberry32(7);
test('distance matches brute force within 3 m near the road', () => {
  for (let k = 0; k < 300; k++) {
    const s = track.samples[Math.floor(rng() * track.samples.length)], off = (rng() - 0.5) * 80;
    const x = s.pos.x + s.normal.x * off, z = s.pos.z + s.normal.z * off;
    const brute = Math.min(...track.samples.map(q => Math.hypot(q.pos.x - x, q.pos.z - z)));
    expect(Math.abs(Math.min(field.distance(x, z), 60) - Math.min(brute, 60))).toBeLessThan(3);
  }
});
test('road height on the centreline matches the track', () => {
  const s = track.samples[500];
  expect(field.roadHeight(s.pos.x, s.pos.z)).toBeCloseTo(s.pos.y, 0);
});
test('far from the road reports the radius', () => {
  expect(field.distance(TERRAIN_CENTER.x + 900, TERRAIN_CENTER.z + 900)).toBe(60);
});
test('outside the grid returns radius and a finite edge height', () => {
  const x = TERRAIN_CENTER.x + TERRAIN_SIZE, z = TERRAIN_CENTER.z;
  expect(field.distance(x, z)).toBe(60);
  expect(Number.isFinite(field.roadHeight(x, z))).toBe(true);
});
test('builds in under 1 s', () => { const t0 = performance.now(); buildRoadField(track); expect(performance.now() - t0).toBeLessThan(1000); });
