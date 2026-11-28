import {
  BoxGeometry, ConeGeometry, DynamicDrawUsage, Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Object3D, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';
import { boostFor, type DriftState } from './drift';

const SPARKS = 80, SPARK_LIFE = 0.35, GRAVITY = 9;
/** Sparks per second while drifting, from both rear wheels together. */
const SPARK_RATE = 120;
/** Spark colour for each boost level: none yet, blue, orange, pink. */
const LEVELS: Record<number, number> = { 0: 0xdddddd, 0.6: 0x5cc8ff, 1.1: 0xff9f1c, 1.7: 0xff4fd8 };
const BOOST_ORANGE = 0xff9f1c;
/** Rear wheels and exhaust ends, in kart space. */
const REAR = { x: 1.34, y: 0.3, z: -1.0 }, EXHAUST = { x: 0.34, y: 0.95, z: -2.05 };

export const sparkColour = (charge: number): number => LEVELS[boostFor(charge)];

/** What the boost meter shows: drift charge, or full while boosting. */
export function boostMeter(s: DriftState): { value: number; colour: number } {
  if (s.boost > 0) return { value: 1, colour: BOOST_ORANGE };
  return s.drift ? { value: Math.min(s.charge / 2.4, 1), colour: sparkColour(s.charge) } : { value: 0, colour: LEVELS[0] };
}

/** Drift sparks (world space) and exhaust flames (to be added to the kart): one draw call each. */
export function createEffects() {
  const sparks = new InstancedMesh(new BoxGeometry(0.18, 0.18, 0.18), new MeshBasicMaterial(), SPARKS);
  sparks.name = 'sparks';
  sparks.instanceMatrix.setUsage(DynamicDrawUsage);
  sparks.frustumCulled = false;
  const pool = Array.from({ length: SPARKS }, () => ({ life: 0, position: new Vector3(), velocity: new Vector3() }));
  const hidden = new Matrix4().makeScale(0, 0, 0), matrix = new Matrix4(), colour = new Color(), random = mulberry32(7);
  let next = 0, due = 0;

  const cone = (x: number) => new ConeGeometry(0.22, 1, 8).rotateX(-Math.PI / 2).translate(x, 0, -0.5);
  const flames = new Mesh(mergeGeometries([cone(EXHAUST.x), cone(-EXHAUST.x)])!, new MeshBasicMaterial({ color: BOOST_ORANGE }));
  flames.name = 'flames';
  flames.position.set(0, EXHAUST.y, EXHAUST.z);

  const clear = () => {
    pool.forEach((p, i) => { p.life = 0; sparks.setMatrixAt(i, hidden); sparks.setColorAt(i, colour.setHex(LEVELS[0])); });
    sparks.instanceMatrix.needsUpdate = true;
    flames.visible = false;
    due = 0;
  };
  clear();

  return {
    sparks, flames, clear,
    update(dt: number, kart: Object3D, state: DriftState & { speed: number }): void {
      pool.forEach((p, i) => {
        if (p.life <= 0) return;
        p.life -= dt;
        p.position.addScaledVector(p.velocity, dt);
        p.velocity.y -= GRAVITY * dt;
        sparks.setMatrixAt(i, p.life > 0 ? matrix.makeTranslation(p.position) : hidden);
      });
      due = state.drift ? due + dt * SPARK_RATE : 0;
      if (due >= 1) {
        kart.updateWorldMatrix(true, false);
        for (; due >= 1; due--) {
          const i = next++ % SPARKS, p = pool[i], side = i % 2 ? -1 : 1;
          p.life = SPARK_LIFE;
          kart.localToWorld(p.position.set(side * REAR.x, REAR.y, REAR.z));
          p.velocity.set((random() - 0.5) * 4, 1.5 + random() * 2, (random() - 0.5) * 4);
          sparks.setMatrixAt(i, matrix.makeTranslation(p.position));
          sparks.setColorAt(i, colour.setHex(sparkColour(state.charge)));
        }
        sparks.instanceColor!.needsUpdate = true;
      }
      sparks.instanceMatrix.needsUpdate = true;
      flames.visible = state.boost > 0;
      flames.scale.z = 1.2 + random() * 0.5;
    },
  };
}
