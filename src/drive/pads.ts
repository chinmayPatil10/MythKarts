import type { TrackModel, TrackSample } from '../track/trackModel';

/** How far round the lap the boost pads are, and their size on the road centre. */
export const PAD_FRACTIONS = [0.12, 0.47, 0.8];
export const PAD_HALF_WIDTH = 3.5, PAD_HALF_LENGTH = 5;
/** Seconds of boost a pad gives. */
export const PAD_BOOST = 0.9;

export const padSamples = (track: TrackModel): TrackSample[] => PAD_FRACTIONS.map((f) => track.samples[Math.floor(track.samples.length * f)]);

export function onPad(pads: TrackSample[], x: number, z: number): boolean {
  return pads.some((p) => {
    const dx = x - p.pos.x, dz = z - p.pos.z;
    const along = (dx * p.tangent.x + dz * p.tangent.z) / Math.hypot(p.tangent.x, p.tangent.z);
    return Math.abs(along) <= PAD_HALF_LENGTH && Math.abs(dx * p.normal.x + dz * p.normal.z) <= PAD_HALF_WIDTH;
  });
}
