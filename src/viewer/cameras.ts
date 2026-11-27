import { PerspectiveCamera, Vector3 } from 'three';
import { CAMERA_DISTANCE, TOUR_SPEED, WATER_LEVEL } from '../config';
import type { HeightField } from '../terrain/heightField';
import type { TrackModel } from '../track/trackModel';

const TOUR_HEIGHT = 5;
const TOUR_LOOK_AHEAD = 10;
const TOUR_CLEARANCE = 1.5;

/** Keeps `pos` at least `minClearance` above the terrain and the water (mutates and returns it). */
export function clampAboveGround(pos: Vector3, h: HeightField, minClearance = 2): Vector3 {
  const floor = Math.max(h.heightAt(pos.x, pos.z), WATER_LEVEL) + minClearance;
  if (pos.y < floor) pos.y = floor;
  return pos;
}

/** Race-speed camera: rides the road at TOUR_SPEED, 14 m behind and 5 m above, looking 10 m ahead. */
export function tourPose(track: TrackModel, h: HeightField, elapsedSec: number): { position: Vector3; lookAt: Vector3 } {
  const d = elapsedSec * TOUR_SPEED;
  const position = track.pointAt(d - CAMERA_DISTANCE);
  position.y += TOUR_HEIGHT;
  // a hair over the clearance so a clamped camera is strictly above it
  clampAboveGround(position, h, TOUR_CLEARANCE + 0.01);
  const lookAt = track.pointAt(d + TOUR_LOOK_AHEAD);
  lookAt.y += 1.4;
  return { position, lookAt };
}

export function resizeViewport(camera: PerspectiveCamera, renderer: { setSize(w: number, h: number): void }, w: number, h: number): void {
  if (w <= 0 || h <= 0) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

const FLY_SPEED = 40, FLY_FAST = 4;

/** Free-fly camera: WASD (+ Q/E down/up) to move, drag to look, Shift to go fast; never below ground. */
export class FlyCamera {
  readonly keys = new Set<string>();
  yaw = 0;
  pitch = -0.3;
  private dragging = false;

  constructor(readonly camera: PerspectiveCamera, private readonly h: HeightField) {}

  /** Start from wherever the camera is looking now. */
  syncFromCamera(): void {
    const dir = new Vector3(); this.camera.getWorldDirection(dir);
    this.yaw = Math.atan2(-dir.x, -dir.z);
    this.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  }

  step(dt: number): void {
    const k = this.keys, fast = k.has('ShiftLeft') || k.has('ShiftRight') ? FLY_FAST : 1;
    const forward = new Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    const right = new Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new Vector3();
    if (k.has('KeyW') || k.has('ArrowUp')) move.add(forward);
    if (k.has('KeyS') || k.has('ArrowDown')) move.sub(forward);
    if (k.has('KeyD') || k.has('ArrowRight')) move.add(right);
    if (k.has('KeyA') || k.has('ArrowLeft')) move.sub(right);
    if (k.has('KeyE')) move.y += 1;
    if (k.has('KeyQ')) move.y -= 1;
    if (move.lengthSq() > 0) this.camera.position.addScaledVector(move.normalize(), FLY_SPEED * fast * dt);
    clampAboveGround(this.camera.position, this.h);
    this.camera.lookAt(this.camera.position.clone().add(forward));
  }

  /** Wire keyboard and pointer input. Returns a function that removes the listeners. */
  attach(el: HTMLElement, isActive: () => boolean): () => void {
    const down = (e: KeyboardEvent) => { if (isActive()) this.keys.add(e.code); };
    const up = (e: KeyboardEvent) => this.keys.delete(e.code);
    const blur = () => this.keys.clear();
    const pdown = (e: PointerEvent) => { if (isActive()) { this.dragging = true; el.setPointerCapture?.(e.pointerId); } };
    const pup = () => { this.dragging = false; };
    const pmove = (e: PointerEvent) => {
      if (!this.dragging) return;
      this.yaw -= e.movementX * 0.003;
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - e.movementY * 0.003));
    };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    el.addEventListener('pointerdown', pdown); window.addEventListener('pointerup', pup); window.addEventListener('pointermove', pmove);
    return () => {
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur);
      el.removeEventListener('pointerdown', pdown); window.removeEventListener('pointerup', pup); window.removeEventListener('pointermove', pmove);
    };
  }
}
