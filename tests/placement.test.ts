import { Group, Vector3 } from 'three';
import { closeKarts, placeOnTrack } from '../src/karts/placement';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';

test('player plus the two nearest others are close', () => expect(closeKarts([50, 3, 4, 5, 6], 0)).toEqual([true, true, true, false, false]));
test('others beyond 24 m stay far', () => expect(closeKarts([0, 23.9, 24.1], 0)).toEqual([true, true, false]));
test('without a player only two are close', () => expect(closeKarts([1, 2, 3], null)).toEqual([true, true, false]));
const track = buildTrack(OLYMPUS_POINTS);
test('a kart on the steepest climb tilts with the road and sits on it', () => {
  const s = track.samples.reduce((a, b) => (b.tangent.y > a.tangent.y ? b : a)), g = new Group();
  placeOnTrack(g, track, s.dist, 0);
  expect(g.position.y).toBeCloseTo(s.pos.y + 0.02, 1);
  const fwd = new Vector3(0, 0, 1).applyQuaternion(g.quaternion); expect(fwd.dot(s.tangent)).toBeGreaterThan(0.999);
});
test('positive lateral is left of travel', () => {
  const g = new Group(); placeOnTrack(g, track, 30, 3);
  expect(track.lateral(g.position.x, g.position.z, track.nearestIndex(g.position.x, g.position.z))).toBeCloseTo(3, 1);
});
