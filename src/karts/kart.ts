import {
  BackSide, BufferGeometry, CircleGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config';
import type { Detail, KartBuilder, WheelSpec } from './types';

export const MAX_STEER = 0.35, OUTLINE_WIDTH = 0.035;

export type Kart = {
  /** Contains meshes named 'body', 'wheel' (x4), 'outline' (child of each of those) and 'shadow'. */
  group: Group;
  setDetail(close: boolean): void;
  /** speed in m/s (negative = reversing); steer −1..1, positive = left. */
  update(dt: number, speed: number, steer: number): void;
};

const solid = new MeshLambertMaterial({ vertexColors: true });
/** Back faces pushed out along their normals: a dark rim around the shape. */
const outline = new MeshBasicMaterial({ color: PALETTE.ink, side: BackSide });
outline.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 outlineNormal;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += outlineNormal * ${OUTLINE_WIDTH};`);
};
outline.customProgramCacheKey = () => 'kart-outline';

/** Soft dark patch standing in for a real shadow. */
const shadowGeometry = new CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const shadowMaterial = new MeshBasicMaterial({ color: 0x101830, transparent: true, opacity: 0.28, depthWrite: false });

/**
 * Gives every vertex an `outlineNormal`: the average of the face directions meeting at
 * its position. Pushing along it keeps the rim closed at hard edges.
 */
function addOutlineNormals(g: BufferGeometry): void {
  const p = g.getAttribute('position'), n = g.getAttribute('normal');
  const at = (i: number) => `${Math.round(p.getX(i) * 1000)},${Math.round(p.getY(i) * 1000)},${Math.round(p.getZ(i) * 1000)}`;
  const places = new Map<string, { sum: Vector3; seen: Set<string> }>();
  for (let i = 0; i < p.count; i++) {
    const key = at(i), v = new Vector3(n.getX(i), n.getY(i), n.getZ(i));
    let place = places.get(key);
    if (!place) places.set(key, (place = { sum: new Vector3(), seen: new Set() }));
    // count each direction once, however many triangles repeat it
    const direction = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!place.seen.has(direction)) { place.seen.add(direction); place.sum.add(v); }
  }
  for (const place of places.values()) {
    if (place.sum.lengthSq() < 1e-6) place.sum.set(0, 1, 0); // directions that cancel out
    place.sum.normalize();
  }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) places.get(at(i))!.sum.toArray(out, i * 3);
  g.setAttribute('outlineNormal', new Float32BufferAttribute(out, 3));
}

type Built = { body: BufferGeometry; wheels: WheelSpec[] };
const cache = new WeakMap<KartBuilder, Partial<Record<Detail, Built>>>();

/** Geometry for a builder at one detail level, built once and shared by every matching kart. */
function built(build: KartBuilder, detail: Detail): Built {
  let levels = cache.get(build);
  if (!levels) cache.set(build, (levels = {}));
  let result = levels[detail];
  if (!result) {
    const model = build(detail);
    const parts = (['engine', 'flair', 'driver'] as const).map((n) => model.slots[n].translate(...model.anchors[n]));
    result = levels[detail] = { body: mergeGeometries([model.slots.body, ...parts])!, wheels: model.wheels };
    for (const g of new Set([result.body, ...result.wheels.map((w) => w.geometry)])) addOutlineNormals(g);
  }
  return result;
}

export function createKart(build: KartBuilder): Kart {
  const group = new Group();
  group.name = 'kart';
  const outlined = (geometry: BufferGeometry, name: string) => {
    const mesh = new Mesh(geometry, solid), rim = new Mesh(geometry, outline);
    mesh.name = name; mesh.receiveShadow = true; rim.name = 'outline'; rim.visible = false;
    mesh.add(rim); group.add(mesh);
    return mesh;
  };

  const start = built(build, 'far');
  const body = outlined(start.body, 'body');
  const wheels = start.wheels.map((spec) => {
    const mesh = outlined(spec.geometry, 'wheel');
    mesh.position.set(...spec.position); mesh.rotation.order = 'YXZ';
    return { mesh, spec, roll: 0 };
  });
  const shadow = new Mesh(shadowGeometry, shadowMaterial);
  shadow.name = 'shadow'; shadow.scale.set(1.9, 1, 2.4); shadow.position.y = 0.03;
  group.add(shadow);

  let isClose = false;
  const wear = (mesh: Mesh, geometry: BufferGeometry) => {
    mesh.geometry = geometry;
    const rim = mesh.children[0] as Mesh;
    rim.geometry = geometry; rim.visible = isClose;
  };

  return {
    group,
    setDetail(close) {
      if (close === isClose) return;
      isClose = close;
      const parts = built(build, close ? 'close' : 'far');
      wear(body, parts.body);
      wheels.forEach((w, i) => wear(w.mesh, parts.wheels[i].geometry));
    },
    update(dt, speed, steer) {
      const turn = Math.max(-1, Math.min(1, steer)) * MAX_STEER;
      for (const w of wheels) {
        w.roll = (w.roll + (speed * dt) / w.spec.radius) % (Math.PI * 2);
        w.mesh.rotation.x = w.roll;
        w.mesh.rotation.y = w.spec.front ? turn : 0;
      }
    },
  };
}
