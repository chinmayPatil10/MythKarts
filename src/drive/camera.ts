import { Vector3, type PerspectiveCamera } from 'three';
import type { HeightField } from '../terrain/heightField';
import { clampAboveGround } from '../viewer/cameras';
import type { DriveSettings } from './input';

const LOOK_AHEAD = 4, LOOK_HEIGHT = 1.4, CLEARANCE = 1.5;
const YAW_LAG = 4, POSITION_LAG = 8;
const BASE_FOV = 68, SPEED_FOV = 14, FOV_SPEED = 56;
/** Extra view while boosting, and how fast it comes and goes. */
const BOOST_FOV = 6, BOOST_LAG = 5;

export type ChaseTarget = { position: Vector3; heading: number; speed: number; boosting?: boolean };

/** Follows behind the kart, lagging a little, and widens the view as it speeds up. */
export function createChaseCamera(heights: HeightField) {
  const position = new Vector3(), desired = new Vector3();
  let yaw = 0, boost = 0;
  return {
    update(camera: PerspectiveCamera, target: ChaseTarget, settings: DriveSettings, dt: number, snap = false): void {
      const turn = Math.atan2(Math.sin(target.heading - yaw), Math.cos(target.heading - yaw)); // the short way
      yaw = snap ? target.heading : yaw + turn * (1 - Math.exp(-YAW_LAG * dt));
      const fx = Math.sin(yaw), fz = Math.cos(yaw), p = target.position;
      desired.set(p.x - fx * settings.distance, p.y + settings.height, p.z - fz * settings.distance);
      if (snap) position.copy(desired);
      else position.lerp(desired, 1 - Math.exp(-POSITION_LAG * dt));
      camera.position.copy(position);
      clampAboveGround(camera.position, heights, CLEARANCE);
      camera.lookAt(p.x + fx * LOOK_AHEAD, p.y + LOOK_HEIGHT, p.z + fz * LOOK_AHEAD);
      const wanted = target.boosting ? 1 : 0;
      boost = snap ? wanted : boost + (wanted - boost) * (1 - Math.exp(-BOOST_LAG * dt));
      camera.fov = BASE_FOV + Math.min(Math.abs(target.speed) / FOV_SPEED, 1) * SPEED_FOV + BOOST_FOV * boost;
      camera.updateProjectionMatrix();
    },
  };
}
