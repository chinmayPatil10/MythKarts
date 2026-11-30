import { Group, PerspectiveCamera, Vector3 } from 'three';
import type { TrackModel } from '../track/trackModel';
import { createKart, type Kart } from './kart';
import { closeKarts, placeOnTrack } from './placement';
import { ROSTER, type KartDesign } from './roster';

export type ShowcaseCount = 0 | 1 | 8;
export type Showcase = {
  group: Group;
  readonly count: ShowcaseCount;
  setCount(n: ShowcaseCount): void;
  /** With one kart showing, shows the next of the roster. */
  next(): void;
  /** Picks which of the roster the single view shows. */
  show(index: number): void;
  /** Shows this design in the single view, such as a kart with parts fitted. */
  wear(design: KartDesign): void;
  /** The names of the karts showing. */
  names(): string[];
  /** Moves wheels, picks detail by distance and writes the camera pose; does nothing to the camera when count is 0. */
  tick(dt: number, camera: PerspectiveCamera): void;
};

const SHOW_SPEED = 6, ONE_AT = 32;
/** The roster entries in the pack of eight: all three eras, mixed. */
const PACK_ORDER = [0, 4, 8, 1, 5, 9, 2, 6];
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
  let karts: Kart[] = [], names: string[] = [], count: ShowcaseCount = 0, time = 0, single = 0;
  let worn: KartDesign | null = null;

  const fill = (n: ShowcaseCount) => {
    group.clear();
    const designs = n === 1 ? [worn ?? ROSTER[single]] : PACK_ORDER.slice(0, n).map((i) => ROSTER[i]);
    names = designs.map((d) => d.name);
    karts = designs.map((design, i) => {
      const kart = createKart(design.build);
      if (n === 1) placeOnTrack(kart.group, track, ONE_AT, 0);
      else placeOnTrack(kart.group, track, 18 + Math.floor(i / 2) * 9 + (i % 2) * 2, i % 2 ? -3 : 3);
      group.add(kart.group);
      return kart;
    });
  };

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
      fill(n);
    },
    next() {
      if (count !== 1) return;
      single = (single + 1) % ROSTER.length;
      worn = null;
      fill(count);
    },
    show(index) {
      if (index === single && !worn) return;
      single = index;
      worn = null;
      if (count === 1) fill(count);
    },
    wear(design) {
      if (worn === design) return;
      worn = design;
      single = Math.max(0, ROSTER.findIndex((d) => d.id === design.id));
      if (count === 1) fill(count);
    },
    names: () => [...names],
    tick(dt, camera) {
      if (!count) return;
      time += dt;
      aim(camera);
      const close = closeKarts(karts.map((k) => k.group.position.distanceTo(camera.position)), null);
      karts.forEach((k, i) => { k.setDetail(close[i]); k.update(dt, SHOW_SPEED, Math.sin(time * 0.8 + i)); });
    },
  };
}
