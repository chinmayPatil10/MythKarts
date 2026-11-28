import { onPad, padSamples } from '../src/drive/pads';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';

const track = buildTrack(OLYMPUS_POINTS), pads = padSamples(track);
test('three pads on road away from the bridge and start', () => {
  expect(pads.length).toBe(3);
  for (const p of pads) {
    expect(p.dist).toBeGreaterThan(170); expect(onPad(pads, p.pos.x, p.pos.z)).toBe(true);
    expect(onPad(pads, p.pos.x + p.normal.x * 3.4, p.pos.z + p.normal.z * 3.4)).toBe(true);
    expect(onPad(pads, p.pos.x + p.normal.x * 3.7, p.pos.z + p.normal.z * 3.7)).toBe(false);
    expect(onPad(pads, p.pos.x + p.tangent.x * 6, p.pos.z + p.tangent.z * 6)).toBe(false);
  }
});
