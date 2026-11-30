import {
  AdditiveBlending, BackSide, Box3, BufferGeometry, CircleGeometry, Float32BufferAttribute, Group, type Material, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config';
import { paint } from './shapes';
import type { Detail, KartBuilder, WheelSpec } from './types';

export const MAX_STEER = 0.35, OUTLINE_WIDTH = 0.035;

/** Radians of leg swing per metre travelled, the speed at which legs reach full swing, and the hover bob. */
const STRIDE_RATE = 0.45, FULL_STRIDE_AT = 4, BOB = 0.07, BOB_RATE = 2.4;

export type Kart = {
  /** Contains meshes named 'body', 'wheel', 'outline' (child of each of those) and 'shadow'; maybe 'glow', 'glass' and 'pool'. */
  group: Group;
  /** Releases the graphics data that belongs to this kart alone. */
  dispose(): void;
  /** Where the legs are in their stride, and how fully they swing (0 to 1). */
  gait(): { phase: number; amount: number };
  setDetail(close: boolean): void;
  /** speed in m/s (negative = reversing); steer −1..1, positive = left. */
  update(dt: number, speed: number, steer: number): void;
};

type Uniforms = { uPhase: { value: number }; uAmount: { value: number } };

/** A kart material: with `rim`, the back faces pushed out along their normals; with `legs`, swinging parts. */
function patched<M extends Material>(material: M, rim: boolean, legs: Uniforms | null): M {
  if (!rim && !legs) return material;
  material.onBeforeCompile = (shader) => {
    if (legs) Object.assign(shader.uniforms, legs);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
${rim ? 'attribute vec3 outlineNormal;' : ''}
${legs ? 'attribute vec4 swing;\nuniform float uPhase;\nuniform float uAmount;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
${rim ? `transformed += outlineNormal * ${OUTLINE_WIDTH};` : ''}
${legs ? `if (swing.x > 0.0) {
  float angle = swing.x * uAmount * sin(uPhase + swing.y);
  vec2 from = transformed.yz - swing.zw;
  transformed.yz = swing.zw + vec2(cos(angle) * from.x - sin(angle) * from.y, sin(angle) * from.x + cos(angle) * from.y);
}` : ''}`);
  };
  material.customProgramCacheKey = () => `kart-${rim ? 'rim' : 'solid'}-${legs ? 'legs' : 'still'}`;
  return material;
}
const paintwork = () => new MeshLambertMaterial({ vertexColors: true });
const rimPaint = () => new MeshBasicMaterial({ color: PALETTE.ink, side: BackSide });
const solid = paintwork();
/** Back faces pushed out along their normals: a dark rim around the shape. */
const outline = patched(rimPaint(), true, null);
const glowing = new MeshBasicMaterial({ vertexColors: true });
const glassy = new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, emissive: 0x335566 });
/** The light patch under a hovering craft. */
const shine = new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false });
const poolShape = new CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(1.9, 1, 2.7).translate(0, 0.08, 0);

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

type Built = { body: BufferGeometry; wheels: WheelSpec[]; glow?: BufferGeometry; glass?: BufferGeometry; hover?: number; length: number };
const cache = new WeakMap<KartBuilder, Partial<Record<Detail, Built>>>();

/** Geometry for a builder at one detail level, built once and shared by every matching kart. */
function built(build: KartBuilder, detail: Detail): Built {
  let levels = cache.get(build);
  if (!levels) cache.set(build, (levels = {}));
  let result = levels[detail];
  if (!result) {
    const model = build(detail);
    const parts = (['engine', 'flair', 'driver'] as const).map((n) => model.slots[n].translate(...model.anchors[n]));
    const body = mergeGeometries([model.slots.body, ...parts])!, size = new Box3().setFromBufferAttribute(body.getAttribute('position') as Float32BufferAttribute);
    const { wheels, glow, glass, hover } = model;
    result = levels[detail] = { body, wheels, glow, glass, hover, length: size.max.z - size.min.z };
    for (const g of new Set([result.body, ...result.wheels.map((w) => w.geometry)])) addOutlineNormals(g);
  }
  return result;
}

/** Karts made so far, so that no two start in step. */
let made = 0;

export function createKart(build: KartBuilder): Kart {
  const group = new Group();
  group.name = 'kart';
  const outlined = (parent: Group, geometry: BufferGeometry, name: string, paintWith: Material = solid, edgeWith: Material = outline) => {
    const mesh = new Mesh(geometry, paintWith), rim = new Mesh(geometry, edgeWith);
    mesh.name = name; mesh.receiveShadow = true; rim.name = 'outline'; rim.visible = false;
    mesh.add(rim); parent.add(mesh);
    return mesh;
  };

  const start = built(build, 'far'), order = made++;
  const legs: Uniforms | null = start.body.getAttribute('swing') ? { uPhase: { value: order * 1.7 }, uAmount: { value: 0 } } : null;
  // a floating craft's body bobs inside its own group
  const frame = start.hover === undefined ? group : new Group();
  if (frame !== group) group.add(frame);
  const own: { dispose(): void }[] = [];
  const mine = <T extends { dispose(): void }>(thing: T): T => { own.push(thing); return thing; };
  const body = legs
    ? outlined(frame, start.body, 'body', mine(patched(paintwork(), false, legs)), mine(patched(rimPaint(), true, legs)))
    : outlined(frame, start.body, 'body');
  const extra = (geometry: BufferGeometry | undefined, name: string, material: Material) => {
    if (!geometry) return null;
    const mesh = new Mesh(geometry, material);
    mesh.name = name; frame.add(mesh);
    return mesh;
  };
  const glow = extra(start.glow, 'glow', glowing), glass = extra(start.glass, 'glass', glassy);
  if (start.hover !== undefined) {
    const pool = new Mesh(mine(paint(poolShape.clone(), start.hover)), shine);
    pool.name = 'pool'; group.add(pool);
  }
  let clock = order * 0.9;
  const wheels = start.wheels.map((spec) => {
    const mesh = outlined(group, spec.geometry, 'wheel');
    mesh.position.set(...spec.position); mesh.rotation.order = 'YXZ';
    return { mesh, spec, roll: 0 };
  });
  const shadow = new Mesh(shadowGeometry, shadowMaterial);
  shadow.name = 'shadow'; shadow.scale.set(1.9, 1, Math.max(2.4, start.length * 0.55)); shadow.position.y = 0.03;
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
      if (glow && parts.glow) glow.geometry = parts.glow;
      if (glass && parts.glass) glass.geometry = parts.glass;
      wheels.forEach((w, i) => wear(w.mesh, parts.wheels[i].geometry));
    },
    dispose: () => own.forEach((thing) => thing.dispose()),
    gait: () => ({ phase: legs?.uPhase.value ?? 0, amount: legs?.uAmount.value ?? 0 }),
    update(dt, speed, steer) {
      if (legs) {
        legs.uAmount.value = Math.min(Math.abs(speed) / FULL_STRIDE_AT, 1);
        legs.uPhase.value = (legs.uPhase.value + dt * speed * STRIDE_RATE) % (Math.PI * 2);
      }
      if (frame !== group) { clock += dt; frame.position.y = Math.sin(clock * BOB_RATE) * BOB; }
      const turn = Math.max(-1, Math.min(1, steer)) * MAX_STEER;
      for (const w of wheels) {
        w.roll = (w.roll + (speed * dt) / w.spec.radius) % (Math.PI * 2);
        w.mesh.rotation.x = w.roll;
        w.mesh.rotation.y = w.spec.front ? turn : 0;
      }
    },
  };
}
