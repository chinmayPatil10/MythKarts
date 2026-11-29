import {
  ConeGeometry, DataTexture, DoubleSide, DynamicDrawUsage, Color, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, Object3D,
  PlaneGeometry, RGBAFormat, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';
import type { KartModel } from '../karts/types';
import { boostFor, isBoosting, type DriftState } from './drift';

const SPARKS = 80, SPARK_LIFE = 0.35, GRAVITY = 9;
/** Sparks per second while drifting, from both rear wheels together. */
const SPARK_RATE = 120;
/** Spark colour for each boost level: none yet, blue, orange, pink. */
const LEVELS: Record<number, number> = { 0: 0xdddddd, 0.6: 0x5cc8ff, 1.1: 0xff9f1c, 1.7: 0xff4fd8 };
const BOOST_ORANGE = 0xff9f1c;
/** A spark's width, and its length when still and for each m/s it flies (m). */
const WIDTH = 0.22, LENGTH = 0.4, STRETCH = 0.16;
const GLOW_SIZE = 64;

/** A round glow, solid in the middle and fading to nothing at the edge. */
function glowTexture(): DataTexture {
  const n = GLOW_SIZE, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2; // 0 in the middle, 1 at the edge
    const strength = d < 0.3 ? 1 : Math.max(0, 1 - (d - 0.3) / 0.7) ** 1.6;
    data.set([255, 255, 255, Math.round(strength * 255)], (y * n + x) * 4);
  }
  const texture = new DataTexture(data, n, n, RGBAFormat);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The spark's material: its colour at the rim, white-hot at the core. */
function sparkMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = mix(outgoingLight, vec3(1.0), smoothstep(0.75, 1.0, diffuseColor.a));
      #include <opaque_fragment>`);
  };
  return material;
}
/** Where a kart throws sparks (its rear wheels) and flames (its exhausts), in kart space. */
export type KartPoints = { rear: { x: number; y: number; z: number }; exhaust: { y: number; z: number } };
const EXHAUST_X = 0.34;
/** The Bolt Racer's, used until a kart is fitted. */
const BOLT: KartPoints = { rear: { x: 1.34, y: 0.3, z: -1.0 }, exhaust: { y: 0.95, z: -2.05 } };

export function kartPoints(model: KartModel): KartPoints {
  const rear = model.wheels.filter((w) => w.position[2] < 0 && w.position[0] > 0)[0];
  const body = model.slots.body.clone(), engine = model.slots.engine.clone().translate(...model.anchors.engine);
  body.computeBoundingBox(); engine.computeBoundingBox();
  const back = Math.min(body.boundingBox!.min.z, engine.boundingBox!.min.z);
  return {
    rear: rear ? { x: rear.position[0], y: 0.3, z: rear.position[2] } : { x: 0.9, y: 0.3, z: back * 0.6 },
    exhaust: { y: model.anchors.engine[1], z: back + 0.05 },
  };
}

export const sparkColour = (charge: number): number => LEVELS[boostFor(charge)];

/** Drift sparks (world space) and exhaust flames (to be added to the kart): one draw call each. */
export function createEffects() {
  const sparks = new InstancedMesh(new PlaneGeometry(1, 1), sparkMaterial(), SPARKS);
  sparks.name = 'sparks';
  sparks.instanceMatrix.setUsage(DynamicDrawUsage);
  sparks.frustumCulled = false;
  const pool = Array.from({ length: SPARKS }, () => ({ life: 0, position: new Vector3(), velocity: new Vector3() }));
  const hidden = new Matrix4().makeScale(0, 0, 0), matrix = new Matrix4(), colour = new Color(), random = mulberry32(7);
  let next = 0, due = 0;
  const across = new Vector3(), along = new Vector3(), toEye = new Vector3(), viewer = new Vector3(0, 8, -14);

  /** A streak lying along the way the spark flies, turned to face the viewer, shrinking as it dies. */
  const streak = (p: (typeof pool)[number]) => {
    const speed = p.velocity.length(), fade = Math.min(1, p.life / SPARK_LIFE + 0.25);
    along.copy(p.velocity).normalize();
    toEye.copy(viewer).sub(p.position).normalize();
    across.crossVectors(along, toEye);
    if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
    across.normalize();
    toEye.crossVectors(across, along).normalize();
    along.multiplyScalar((LENGTH + speed * STRETCH) * fade);
    across.multiplyScalar(WIDTH * fade);
    return matrix.makeBasis(across, along, toEye).setPosition(p.position);
  };

  const cone = (x: number) => new ConeGeometry(0.22, 1, 8).rotateX(-Math.PI / 2).translate(x, 0, -0.5);
  const flames = new Mesh(mergeGeometries([cone(EXHAUST_X), cone(-EXHAUST_X)])!, new MeshBasicMaterial({ color: BOOST_ORANGE }));
  flames.name = 'flames';
  let points = BOLT;
  const fit = (to: KartPoints) => { points = to; flames.position.set(0, to.exhaust.y, to.exhaust.z); };
  fit(BOLT);

  const clear = () => {
    pool.forEach((p, i) => { p.life = 0; sparks.setMatrixAt(i, hidden); sparks.setColorAt(i, colour.setHex(LEVELS[0])); });
    sparks.instanceMatrix.needsUpdate = true;
    flames.visible = false;
    due = 0;
  };
  clear();

  return {
    sparks, flames, clear, fit,
    /** `eye` is where the camera is, for the sparks to face. */
    update(dt: number, kart: Object3D, state: DriftState & { speed: number }, eye?: Vector3): void {
      if (eye) viewer.copy(eye);
      pool.forEach((p, i) => {
        if (p.life <= 0) return;
        p.life -= dt;
        p.position.addScaledVector(p.velocity, dt);
        p.velocity.y -= GRAVITY * dt;
        sparks.setMatrixAt(i, p.life > 0 ? streak(p) : hidden);
      });
      due = state.drift ? due + dt * SPARK_RATE : 0;
      if (due >= 1) {
        kart.updateWorldMatrix(true, false);
        for (; due >= 1; due--) {
          const i = next++ % SPARKS, p = pool[i], side = i % 2 ? -1 : 1;
          p.life = SPARK_LIFE;
          kart.localToWorld(p.position.set(side * points.rear.x, points.rear.y, points.rear.z));
          p.velocity.set((random() - 0.5) * 4, 1.5 + random() * 2, (random() - 0.5) * 4);
          sparks.setMatrixAt(i, streak(p));
          sparks.setColorAt(i, colour.setHex(sparkColour(state.charge)));
        }
        sparks.instanceColor!.needsUpdate = true;
      }
      sparks.instanceMatrix.needsUpdate = true;
      flames.visible = isBoosting(state);
      flames.scale.z = 1.2 + random() * 0.5;
    },
  };
}
