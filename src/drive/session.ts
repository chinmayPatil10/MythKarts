import { Group, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { boltRacer } from '../karts/boltRacer';
import { createKart } from '../karts/kart';
import type { HeightField } from '../terrain/heightField';
import type { WaterModel } from '../terrain/water';
import type { TrackModel } from '../track/trackModel';
import { createChaseCamera } from './camera';
import { createGround } from './ground';
import { STEP, stepKart, type KartState } from './handling';
import { DEFAULT_SETTINGS, type DriveInput, type DriveSettings } from './input';

const MAX_FRAME = 0.1;
const START_DIST = 26, START_LATERAL = 3.5;
const GRADE_REACH = 2, TILT_LONG = 1.5, TILT_SIDE = 1.2, TILT_LAG = 12;
/** A tilt probe further than this from the ground under the kart is over an edge, so it is ignored. */
const MAX_PROBE_DROP = 1.2;

/** The drivable kart: fixed handling steps on the ground, returns to the road, and its chase camera. */
export function createDrive(track: TrackModel, heights: HeightField, water: WaterModel) {
  const ground = createGround(track, heights, water), chase = createChaseCamera(heights);
  const kart = createKart(boltRacer);
  kart.setDetail(true);
  const group = new Group();
  group.name = 'player';
  group.visible = false;
  group.add(kart.group);

  const startIndex = Math.round(START_DIST / (track.length / track.samples.length)), start = track.samples[startIndex];
  let state: KartState = {
    ...ground.returnPose(startIndex),
    x: start.pos.x + start.normal.x * START_LATERAL, z: start.pos.z + start.normal.z * START_LATERAL,
  };
  let index = startIndex, pending = 0, returns = 0, snap = true;
  /** The state one step before `state`; the kart is drawn between the two. */
  let previous = state;

  const forward = new Vector3(), left = new Vector3(), up = new Vector3(), basis = new Matrix4();
  const smoothUp = new Vector3(0, 1, 0), drawn = { heading: state.heading, speed: 0 };

  /**
   * Draws the kart `alpha` of the way from the previous step to the latest, standing on the
   * ground. Only the ground's up direction is smoothed (by `blend`), never the heading.
   */
  const stand = (alpha: number, blend: number) => {
    const mix = (a: number, b: number) => a + (b - a) * alpha;
    const x = mix(previous.x, state.x), z = mix(previous.z, state.z);
    drawn.heading = mix(previous.heading, state.heading);
    drawn.speed = state.speed;
    const y = ground.surface(x, z, index).y;
    const fx = Math.sin(drawn.heading), fz = Math.cos(drawn.heading);
    const probe = (ahead: number, side: number) => {
      // left of travel is (fz, -fx)
      const h = ground.surface(x + fx * ahead + fz * side, z + fz * ahead - fx * side, index).y;
      return Math.abs(h - y) > MAX_PROBE_DROP ? y : h;
    };
    forward.set(fx * TILT_LONG * 2, probe(TILT_LONG, 0) - probe(-TILT_LONG, 0), fz * TILT_LONG * 2).normalize();
    left.set(fz * TILT_SIDE * 2, probe(0, TILT_SIDE) - probe(0, -TILT_SIDE), -fx * TILT_SIDE * 2).normalize();
    up.crossVectors(forward, left).normalize();
    smoothUp.lerp(up, blend).normalize();
    // the exact heading, laid onto the smoothed ground plane
    forward.set(fx, 0, fz).addScaledVector(smoothUp, -(fx * smoothUp.x + fz * smoothUp.z)).normalize();
    left.crossVectors(smoothUp, forward);
    group.position.set(x, y, z);
    group.quaternion.setFromRotationMatrix(basis.makeBasis(left, smoothUp, forward));
  };

  const follow = (camera: PerspectiveCamera, settings: DriveSettings, dt: number) =>
    chase.update(camera, { position: group.position, heading: drawn.heading, speed: drawn.speed }, settings, dt, snap);

  const putBack = () => { state = previous = ground.returnPose(index); snap = true; };

  return {
    group,
    settings: { ...DEFAULT_SETTINGS } as DriveSettings,
    get state() { return state; },
    /** Times the kart has been put back on the road without being asked. */
    get returns() { return returns; },
    enter(camera: PerspectiveCamera): void {
      group.visible = true;
      stand(1, 1);
      snap = true;
      follow(camera, this.settings, 0);
      snap = false;
    },
    /** Hides the kart and stops it, keeping its place and direction. */
    leave(): void {
      group.visible = false;
      pending = 0;
      state = previous = { ...state, speed: 0, vx: 0, vz: 0, steer: 0 };
    },
    reset(): void { putBack(); stand(1, 1); },
    tick(dt: number, input: DriveInput, camera: PerspectiveCamera): void {
      const frame = Math.min(dt, MAX_FRAME);
      for (pending += frame; pending >= STEP - 1e-9; pending -= STEP) {
        const fx = Math.sin(state.heading) * GRADE_REACH, fz = Math.cos(state.heading) * GRADE_REACH;
        const grade = (ground.surface(state.x + fx, state.z + fz, index).y - ground.surface(state.x - fx, state.z - fz, index).y) / (GRADE_REACH * 2);
        previous = state;
        // over an edge the "slope" is a drop, not a hill
        state = stepKart(state, input, Math.abs(grade) > 0.5 ? 0 : grade, this.settings.hill);
        const surface = ground.surface(state.x, state.z, index);
        index = surface.index;
        if (ground.mustReturn(surface)) { putBack(); returns++; }
      }
      const alpha = Math.min(1, Math.max(0, pending / STEP));
      stand(snap ? 1 : alpha, snap ? 1 : 1 - Math.exp(-TILT_LAG * frame));
      kart.update(frame, state.speed, state.steer);
      follow(camera, this.settings, frame);
      snap = false;
    },
  };
}
