import {
  BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial,
  Quaternion, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Limits } from '../drive/limits';
import type { HeightField } from '../terrain/heightField';
import type { TrackModel } from './trackModel';

const RED = 0xe5383b, WHITE = 0xffffff;
const CORNER_REACH = 5, CORNER_RADIUS = 80;
const STACK_OUT = 0.55, STACK_SPACING = 1.1, FENCE_OUT = 0.25, POST_HEIGHT = 1.2;

/** The outside of a corner tighter than 80 m at `index`: +1 left, −1 right; 0 when not tight. */
export function cornerSide(track: TrackModel, index: number): -1 | 0 | 1 {
  const n = track.samples.length, step = track.length / n;
  const a = track.samples[(index - CORNER_REACH + n) % n].tangent, b = track.samples[(index + CORNER_REACH) % n].tangent;
  const angle = Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z));
  if (angle * CORNER_RADIUS <= CORNER_REACH * 2 * step) return 0;
  const turn = b.clone().sub(a).dot(track.samples[index].normal);
  return turn > 0 ? -1 : 1;
}

/**
 * Points on the ground every `STACK_SPACING` or less along the wall line, on the outside of
 * each tight corner. Spaced along the wall, which is longer than the road on a corner.
 */
function stackSpots(track: TrackModel, heights: HeightField, limits: Limits): Vector3[] {
  const n = track.samples.length;
  const sides = track.samples.map((_, i) => cornerSide(track, i));
  const wall = (i: number) => {
    const s = track.samples[i], out = sides[i] * (limits.line(i) + STACK_OUT);
    return new Vector3(s.pos.x + s.normal.x * out, 0, s.pos.z + s.normal.z * out);
  };
  const spots: Vector3[] = [];
  const first = Math.max(sides.indexOf(0), 0); // start between corners, so none is split at sample 0
  for (let k = 0; k < n; k++) {
    const i = (first + k) % n, j = (i + 1) % n;
    if (!sides[i]) continue;
    if (sides[(i - 1 + n) % n] !== sides[i]) spots.push(wall(i));
    if (sides[j] !== sides[i]) continue;
    const a = wall(i), b = wall(j), pieces = Math.ceil(a.distanceTo(b) / STACK_SPACING);
    for (let p = 1; p <= pieces; p++) spots.push(a.clone().lerp(b, p / pieces));
  }
  for (const p of spots) p.y = heights.heightAt(p.x, p.z);
  return spots;
}

/** Red and white tyre stacks along the wall on the outside of tight corners. */
function tyreStacks(track: TrackModel, heights: HeightField, limits: Limits): InstancedMesh {
  const ring = (y: number) => new TorusGeometry(0.38, 0.17, 5, 10).rotateX(Math.PI / 2).translate(0, y, 0);
  const spots = stackSpots(track, heights, limits);
  const stacks = new InstancedMesh(mergeGeometries([ring(0.17), ring(0.5)])!, new MeshLambertMaterial(), spots.length);
  const m = new Matrix4(), colour = new Color();
  spots.forEach((p, k) => {
    stacks.setMatrixAt(k, m.makeTranslation(p.x, p.y, p.z));
    stacks.setColorAt(k, colour.setHex(k % 2 ? WHITE : RED));
  });
  stacks.name = 'tyre-stacks';
  stacks.computeBoundingSphere();
  return stacks;
}

/**
 * Runs of samples where the wall narrows: out from each end of the bridge deck, and both
 * ways from the start arch, as long as the wall keeps widening.
 */
function narrowings(track: TrackModel, limits: Limits): number[][] {
  const n = track.samples.length;
  const walk = (from: number, way: 1 | -1) => {
    const run = [from];
    for (let i = (from + way + n) % n; limits.line(i) > limits.line(run[run.length - 1]); i = (i + way + n) % n) run.push(i);
    return run;
  };
  // the arch wall is flat for a sample either side of the line, so its runs start there
  return [walk(limits.deck.start, -1), walk(limits.deck.end, 1), [0, ...walk(1, 1)], [0, ...walk(n - 1, -1)]];
}

const painted = (g: BufferGeometry, color: number) => {
  const out = g.toNonIndexed(), c = new Color(color), count = out.getAttribute('position').count;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(data, i * 3);
  out.deleteAttribute('uv');
  out.setAttribute('color', new Float32BufferAttribute(data, 3));
  return out;
};

/** A striped fence along both sides wherever the wall narrows: to the bridge and the start arch. */
function approachFence(track: TrackModel, heights: HeightField, limits: Limits): Mesh {
  const parts: BufferGeometry[] = [];
  for (const run of narrowings(track, limits)) for (const side of [1, -1]) {
    const tops = run.map((i, k) => {
      const s = track.samples[i], out = side * (limits.line(i) + FENCE_OUT);
      const x = s.pos.x + s.normal.x * out, z = s.pos.z + s.normal.z * out;
      const ground = Math.max(heights.heightAt(x, z), s.pos.y - 0.3);
      parts.push(painted(new BoxGeometry(0.2, POST_HEIGHT, 0.2).translate(x, ground + POST_HEIGHT / 2, z), k % 2 ? WHITE : RED));
      return new Vector3(x, ground + POST_HEIGHT - 0.1, z);
    });
    for (let k = 1; k < tops.length; k++) {
      const a = tops[k - 1], b = tops[k], span = b.clone().sub(a);
      const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), span.clone().normalize());
      const rail = new BoxGeometry(0.1, 0.18, span.length()).applyQuaternion(turn);
      parts.push(painted(rail.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), k % 2 ? RED : WHITE));
    }
  }
  const fence = new Mesh(mergeGeometries(parts)!, new MeshLambertMaterial({ vertexColors: true }));
  fence.name = 'approach-fence';
  return fence;
}

/** The walls you can see; everywhere else they are invisible. */
export function createBarriers(track: TrackModel, heights: HeightField, limits: Limits): Group {
  const group = new Group();
  group.name = 'barriers';
  group.add(tyreStacks(track, heights, limits), approachFence(track, heights, limits));
  return group;
}
