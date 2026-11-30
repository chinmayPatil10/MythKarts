import {
  BoxGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion,
  SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material, type Object3D,
} from 'three';
import type { TrackModel } from '../track/trackModel';
import { boxPlaces, type Rider } from './items';

const KARTS = 8;

/** The item boxes, and what shows round a kart under a power: a bubble, stone, or a ring. */
export function createItemVisuals(track: TrackModel) {
  const places = boxPlaces(track), group = new Group();
  group.name = 'powers';
  const matrix = new Matrix4(), hidden = new Matrix4().makeScale(0, 0, 0), at = new Vector3(), turn = new Quaternion(), size = new Vector3(), up = new Vector3(0, 1, 0);
  const batch = (name: string, count: number, geometry: BufferGeometry, material: Material) => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.name = name; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, hidden);
    group.add(mesh);
    return mesh;
  };
  const boxes = batch('boxes', places.length, new BoxGeometry(1.5, 1.5, 1.5), new MeshLambertMaterial({ color: 0xffd23f, emissive: 0x7a5200, transparent: true, opacity: 0.85 }));
  const shields = batch('shields', KARTS, new SphereGeometry(3, 16, 10), new MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.28, depthWrite: false }));
  const stones = batch('stones', KARTS, new SphereGeometry(2.7, 8, 6), new MeshLambertMaterial({ color: 0x9a968c, flatShading: true, transparent: true, opacity: 0.72, depthWrite: false }));
  const zaps = batch('zaps', KARTS, new TorusGeometry(2.4, 0.18, 6, 12).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: 0xfff066 }));
  let time = 0;

  return {
    group,
    /** `waiting` is each box's seconds until it returns (none without powers); karts come with where they are drawn. */
    update(dt: number, waiting: number[], riders: Rider[], drawn: Object3D[]): void {
      time += dt;
      places.forEach((p, i) => {
        if (waiting[i] !== 0) return boxes.setMatrixAt(i, hidden);
        turn.setFromAxisAngle(up, time * 1.6 + i);
        boxes.setMatrixAt(i, matrix.compose(at.set(p.x, p.y + Math.sin(time * 2 + i) * 0.2, p.z), turn, size.setScalar(1)));
      });
      boxes.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < KARTS; i++) {
        const k = riders[i], view = drawn[i];
        for (const [mesh, on, lift, spin] of [[shields, k?.shield, 1.2, 0], [stones, k?.stone, 1.1, 0], [zaps, k?.slowed, 2.6, 8]] as const) {
          if (!on || !view) { mesh.setMatrixAt(i, hidden); continue; }
          turn.setFromAxisAngle(up, time * spin);
          mesh.setMatrixAt(i, matrix.compose(at.copy(view.position).addScaledVector(up, lift), turn, size.setScalar(1)));
        }
      }
      for (const mesh of [shields, stones, zaps]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
