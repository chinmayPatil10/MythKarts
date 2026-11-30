import {
  BoxGeometry, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute,
  Quaternion, Shape, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Detail, Vec3 } from './types';

export const triangleCount = (g: BufferGeometry): number => g.getAttribute('position').count / 3;

/** Reduces a geometry to position, normal and one flat colour, so any parts can merge into one draw call. */
export function paint(g: BufferGeometry, color: number): BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(out.attributes)) if (name !== 'position' && name !== 'normal') out.deleteAttribute(name);
  const c = new Color(color), n = out.getAttribute('position').count, data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(data, i * 3);
  out.setAttribute('color', new Float32BufferAttribute(data, 3));
  return out;
}

/** Coloured toy shapes. Far shapes use plain boxes, no bevels and about 40 % of the segments. */
export function shapes(detail: Detail) {
  const far = detail === 'far';
  const seg = (n: number, min: number) => (far ? Math.max(min, Math.round(n * 0.42)) : n);
  const place = (g: BufferGeometry, [x, y, z]: Vec3, color: number) => paint(g.translate(x, y, z), color);
  const turn = (g: BufferGeometry, [x, y, z]: Vec3) => g.rotateX(x).rotateZ(z).rotateY(y);

  return {
    box(size: Vec3, at: Vec3, color: number, rotation: Vec3 = [0, 0, 0]): BufferGeometry {
      const g = far ? new BoxGeometry(...size) : new RoundedBoxGeometry(...size, 1, Math.min(...size) * 0.38);
      return place(turn(g, rotation), at, color);
    },
    ball(radius: number, at: Vec3, color: number, scale: Vec3 = [1, 1, 1]): BufferGeometry {
      // small balls (eyes, hubs, lamps) need far fewer faces than heads
      const small = radius < 0.16;
      const g = new SphereGeometry(radius, seg(small ? 8 : 12, 5), seg(small ? 5 : 8, 3));
      return place(g.scale(...scale), at, color);
    },
    /** Cylinder along Z; r0 at the +Z end. */
    tube(r0: number, r1: number, length: number, at: Vec3, color: number): BufferGeometry {
      return place(new CylinderGeometry(r0, r1, length, seg(10, 6)).rotateX(Math.PI / 2), at, color);
    },
    /** Capsule from one point to another. */
    limb(from: Vec3, to: Vec3, radius: number, color: number): BufferGeometry {
      const a = new Vector3(...from), b = new Vector3(...to), dir = b.clone().sub(a), thin = radius < 0.1;
      const g = new CapsuleGeometry(radius, dir.length(), far || thin ? 1 : 2, far ? 4 : thin ? 5 : 8);
      g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()));
      return place(g, a.add(b).multiplyScalar(0.5).toArray(), color);
    },
    ring(radius: number, thickness: number, at: Vec3, color: number, rotation: Vec3 = [0, 0, 0]): BufferGeometry {
      return place(turn(new TorusGeometry(radius, thickness, seg(6, 3), seg(18, 8)), rotation), at, color);
    },
    /** Top part of a sphere; `sweep` is the fraction of the way from the top to the bottom. */
    cap(radius: number, sweep: number, at: Vec3, color: number, tiltX = 0): BufferGeometry {
      const g = new SphereGeometry(radius, seg(18, 7), seg(10, 4), 0, Math.PI * 2, 0, Math.PI * sweep);
      return place(g.rotateX(tiltX), at, color);
    },
    /** Side outline of [z, y] points pushed out to `width`, centred at x. */
    profile(points: [number, number][], width: number, color: number, x = 0): BufferGeometry {
      const outline = new Shape();
      points.forEach(([z, y], i) => (i ? outline.lineTo(z, y) : outline.moveTo(z, y)));
      const bevel = far ? 0 : Math.min(0.14, width * 0.3), depth = width - bevel * 2;
      const g = new ExtrudeGeometry(outline, { depth, bevelEnabled: !far, bevelSize: bevel * 0.8, bevelThickness: bevel, bevelSegments: 1 });
      return place(g.translate(0, 0, -depth / 2).rotateY(-Math.PI / 2), [x, 0, 0], color);
    },
    /** Cone with the middle of its base at `from` and its tip at `to`. */
    cone(from: Vec3, to: Vec3, radius: number, color: number): BufferGeometry {
      const a = new Vector3(...from), b = new Vector3(...to), dir = b.clone().sub(a);
      const g = new ConeGeometry(radius, dir.length(), far ? 4 : 8);
      g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()));
      return place(g, a.add(b).multiplyScalar(0.5).toArray(), color);
    },
    /** Upright cylinder. */
    drum(top: number, bottom: number, height: number, at: Vec3, color: number): BufferGeometry {
      return place(new CylinderGeometry(top, bottom, height, seg(16, 6)), at, color);
    },
    /** An unpainted ring or part ring, to be turned or squashed before painting. */
    torus(radius: number, thickness: number, around = 18, arc = Math.PI * 2): BufferGeometry {
      return new TorusGeometry(radius, thickness, seg(6, 3), seg(around, 8), arc);
    },
    /** The side of an upright half cylinder facing +Z, seen from outside or, with `inside`, from within. */
    halfWall(top: number, bottom: number, height: number, inside: boolean): BufferGeometry {
      const g = new CylinderGeometry(top, bottom, height, seg(28, 10), 1, true, -Math.PI / 2, Math.PI);
      if (inside) {
        const order = Array.from(g.index!.array);
        for (let i = 0; i < order.length; i += 3) [order[i + 1], order[i + 2]] = [order[i + 2], order[i + 1]];
        g.setIndex(order);
        const n = g.getAttribute('normal');
        for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      }
      return g;
    },
    merge(parts: BufferGeometry[]): BufferGeometry {
      return mergeGeometries(parts)!;
    },
  };
}
export type Shapes = ReturnType<typeof shapes>;
