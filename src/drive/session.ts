import { Group, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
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

  const forward = new Vector3(), left = new Vector3(), up = new Vector3(), basis = new Matrix4(), tilt = new Quaternion();

  /** Stands the kart on the ground, tilted to match it. */
  const stand = (blend: number) => {
    const y = ground.surface(state.x, state.z, index).y;
    const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
    const probe = (ahead: number, side: number) => {
      // left of travel is (fz, -fx)
      const h = ground.surface(state.x + fx * ahead + fz * side, state.z + fz * ahead - fx * side, index).y;
      return Math.abs(h - y) > MAX_PROBE_DROP ? y : h;
    };
    forward.set(fx * TILT_LONG * 2, probe(TILT_LONG, 0) - probe(-TILT_LONG, 0), fz * TILT_LONG * 2).normalize();
    left.set(fz * TILT_SIDE * 2, probe(0, TILT_SIDE) - probe(0, -TILT_SIDE), -fx * TILT_SIDE * 2).normalize();
    up.crossVectors(forward, left).normalize();
    left.crossVectors(up, forward);
    group.position.set(state.x, y, state.z);
    group.quaternion.slerp(tilt.setFromRotationMatrix(basis.makeBasis(left, up, forward)), blend);
  };

  const putBack = () => { state = ground.returnPose(index); snap = true; };

  return {
    group,
    settings: { ...DEFAULT_SETTINGS } as DriveSettings,
    get state() { return state; },
    /** Times the kart has been put back on the road without being asked. */
    get returns() { return returns; },
    enter(camera: PerspectiveCamera): void {
      group.visible = true;
      stand(1);
      chase.update(camera, { position: group.position, heading: state.heading, speed: state.speed }, this.settings, 0, true);
      snap = false;
    },
    leave(): void { group.visible = false; pending = 0; },
    reset(): void { putBack(); stand(1); },
    tick(dt: number, input: DriveInput, camera: PerspectiveCamera): void {
      const frame = Math.min(dt, MAX_FRAME);
      for (pending += frame; pending >= STEP - 1e-9; pending -= STEP) {
        const fx = Math.sin(state.heading) * GRADE_REACH, fz = Math.cos(state.heading) * GRADE_REACH;
        const grade = (ground.surface(state.x + fx, state.z + fz, index).y - ground.surface(state.x - fx, state.z - fz, index).y) / (GRADE_REACH * 2);
        // over an edge the "slope" is a drop, not a hill
        state = stepKart(state, input, Math.abs(grade) > 0.5 ? 0 : grade, this.settings.hill);
        const surface = ground.surface(state.x, state.z, index);
        index = surface.index;
        if (ground.mustReturn(surface)) { putBack(); returns++; }
      }
      stand(snap ? 1 : 1 - Math.exp(-TILT_LAG * frame));
      kart.update(frame, state.speed, input.steer);
      chase.update(camera, { position: group.position, heading: state.heading, speed: state.speed }, this.settings, frame, snap);
      snap = false;
    },
  };
}
