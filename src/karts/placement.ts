import { Matrix4, Vector3, type Object3D } from 'three';
import { CLOSE_KART_OTHERS, CLOSE_KART_RANGE } from '../config';
import type { TrackModel } from '../track/trackModel';

/** Height of the road surface mesh above the track line. */
const ROAD_LIFT = 0.02;

/** Which karts get full detail, given each one's distance from the camera. */
export function closeKarts(distances: number[], player: number | null): boolean[] {
  const close = distances.map((_, i) => i === player);
  distances
    .map((d, i) => ({ d, i }))
    .filter(({ d, i }) => i !== player && d <= CLOSE_KART_RANGE)
    .sort((a, b) => a.d - b.d)
    .slice(0, CLOSE_KART_OTHERS)
    .forEach(({ i }) => { close[i] = true; });
  return close;
}

/** Stands an object on the road `dist` metres round the lap, `lateral` metres left of centre, tilted with the slope. */
export function placeOnTrack(object: Object3D, track: TrackModel, dist: number, lateral: number): void {
  const forward = track.tangentAt(dist);
  const left = new Vector3(forward.z, 0, -forward.x).normalize();
  const up = new Vector3().crossVectors(forward, left);
  object.position.copy(track.pointAt(dist)).addScaledVector(left, lateral);
  object.position.y += ROAD_LIFT;
  object.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(left, up, forward));
}
