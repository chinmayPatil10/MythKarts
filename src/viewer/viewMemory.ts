import { Quaternion, Vector3, type Camera } from 'three';

export type ViewMode = 'title' | 'tour' | 'fly' | 'karts' | 'drive';

/** Remembers the view that was left, so it can be put back with its camera pose. */
export function createViewMemory() {
  const position = new Vector3(), rotation = new Quaternion();
  let saved: { mode: ViewMode; tourStart: number } = { mode: 'tour', tourStart: 0 };
  return {
    save(mode: ViewMode, camera: Camera, tourStart: number): void {
      saved = { mode, tourStart };
      position.copy(camera.position); rotation.copy(camera.quaternion);
    },
    restore(camera: Camera) {
      camera.position.copy(position); camera.quaternion.copy(rotation);
      return saved;
    },
  };
}
