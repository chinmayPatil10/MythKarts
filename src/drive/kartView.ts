import { Group, Matrix4, Vector3 } from 'three';
import { createKart, type Kart } from '../karts/kart';
import type { KartDesign } from '../karts/roster';
import { type Ground, MAX_PROBE_DROP } from './ground';
import type { KartState } from './handling';

const TILT_LONG = 1.5, TILT_SIDE = 1.2, TILT_LAG = 12;
/** How far the kart body angles into a drift, and the height and length of the hop as one starts. */
const DRIFT_ANGLE = 0.4, HOP_HEIGHT = 0.5, HOP_TIME = 0.25;

/** One driven kart as it is drawn: standing on the ground, tilted with it, angled into drifts. */
export function createKartView(design: KartDesign, ground: Ground, group = new Group()) {
  const kart: Kart = createKart(design.build);
  group.add(kart.group);
  const forward = new Vector3(), left = new Vector3(), up = new Vector3(), basis = new Matrix4();
  const smoothUp = new Vector3(0, 1, 0), drawn = { heading: 0, speed: 0 };
  let hop = 0;

  return {
    design,
    name: design.name,
    group,
    kart,
    drawn,
    /** Starts the small hop a drift begins with. */
    hop(): void { hop = HOP_TIME; },
    /** Ends the hop. */
    settle(): void { hop = 0; },
    /**
     * Draws the kart `alpha` of the way from the previous step to the latest. Only the ground's
     * up direction is smoothed (not at all with `snap`), never the heading.
     */
    stand(previous: KartState, state: KartState, index: number, alpha: number, frame: number, snap: boolean): void {
      const mix = (a: number, b: number) => a + (b - a) * alpha;
      const x = mix(previous.x, state.x), z = mix(previous.z, state.z);
      drawn.heading = mix(previous.heading, state.heading);
      drawn.speed = state.speed;
      const y = ground.surface(x, z, index).y;
      const fx = Math.sin(drawn.heading), fz = Math.cos(drawn.heading);
      const probe = (ahead: number, side: number) => {
        // left of travel is (fz, -fx)
        const h = ground.surface(x + fx * ahead + fz * side, z + fz * ahead - fx * side, index).y;
        return Math.abs(h - y) > MAX_PROBE_DROP ? y : h;
      };
      forward.set(fx * TILT_LONG * 2, probe(TILT_LONG, 0) - probe(-TILT_LONG, 0), fz * TILT_LONG * 2).normalize();
      left.set(fz * TILT_SIDE * 2, probe(0, TILT_SIDE) - probe(0, -TILT_SIDE), -fx * TILT_SIDE * 2).normalize();
      up.crossVectors(forward, left).normalize();
      smoothUp.lerp(up, snap ? 1 : 1 - Math.exp(-TILT_LAG * frame)).normalize();
      // the exact heading, laid onto the smoothed ground plane
      forward.set(fx, 0, fz).addScaledVector(smoothUp, -(fx * smoothUp.x + fz * smoothUp.z)).normalize();
      left.crossVectors(smoothUp, forward);
      group.position.set(x, y, z);
      group.quaternion.setFromRotationMatrix(basis.makeBasis(left, smoothUp, forward));
      // the body angles into a drift and hops; the way it travels does not
      kart.group.rotation.y = DRIFT_ANGLE * mix(previous.lean, state.lean);
      hop = Math.max(0, hop - frame);
      kart.group.position.y = hop > 0 ? Math.sin((1 - hop / HOP_TIME) * Math.PI) * HOP_HEIGHT : 0;
    },
  };
}
export type KartView = ReturnType<typeof createKartView>;
