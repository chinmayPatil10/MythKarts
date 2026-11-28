import { Group, PerspectiveCamera, Vector3 } from 'three';
import type { TrackModel } from '../track/trackModel';
import { boltRacer } from './boltRacer';
import { createKart, type Kart } from './kart';
import { closeKarts, placeOnTrack } from './placement';

export type ShowcaseCount = 0 | 1 | 8;
export type Showcase = {
  group: Group;
  readonly count: ShowcaseCount;
  setCount(n: ShowcaseCount): void;
  /** Moves wheels, picks detail by distance and writes the camera pose; does nothing to the camera when count is 0. */
  tick(dt: number, camera: PerspectiveCamera): void;
};

const SHOW_SPEED = 6, ONE_AT = 32;
/** Half of what must fit across the picture, and how far the nearest of it is from the camera. */
const PACK = { half: 5, distance: 9 }, SINGLE = { half: 2.6, distance: 6 };

/** Pulls the camera back along its own view line when the window is too narrow for the karts. */
function fitWidth(camera: PerspectiveCamera, need: { half: number; distance: number }) {
  const tan = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
  camera.translateZ(Math.max(0, need.half / tan - need.distance));
}

/** One kart with a circling camera, or a pack of eight seen from behind, standing near the start line. */
export function createShowcase(track: TrackModel): Showcase {
  const group = new Group();
  group.name = 'kart-showcase';
  let karts: Kart[] = [], count: ShowcaseCount = 0, time = 0;

  const aim = (camera: PerspectiveCamera) => {
    if (count === 8) {
      camera.position.copy(track.pointAt(9)); camera.position.y += 5.5;
      camera.lookAt(track.pointAt(36).add(new Vector3(0, 1, 0)));
      fitWidth(camera, PACK);
    } else {
      const centre = track.pointAt(ONE_AT), angle = 0.7 + time * 0.3;
      camera.position.set(centre.x + Math.sin(angle) * 8, centre.y + 2.6, centre.z + Math.cos(angle) * 8);
      camera.lookAt(centre.x, centre.y + 0.8, centre.z);
      fitWidth(camera, SINGLE);
    }
  };

  return {
    group,
    get count() { return count; },
    setCount(n) {
      if (n === count) return;
      count = n;
      group.clear();
      karts = Array.from({ length: n }, (_, i) => {
        const kart = createKart(boltRacer);
        if (n === 1) placeOnTrack(kart.group, track, ONE_AT, 0);
        else placeOnTrack(kart.group, track, 18 + Math.floor(i / 2) * 9 + (i % 2) * 2, i % 2 ? -3 : 3);
        group.add(kart.group);
        return kart;
      });
    },
    tick(dt, camera) {
      if (!count) return;
      time += dt;
      aim(camera);
      const close = closeKarts(karts.map((k) => k.group.position.distanceTo(camera.position)), null);
      karts.forEach((k, i) => { k.setDetail(close[i]); k.update(dt, SHOW_SPEED, Math.sin(time * 0.8 + i)); });
    },
  };
}
