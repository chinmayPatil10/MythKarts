import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4,
  MeshLambertMaterial, Quaternion, SRGBColorSpace, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CURB_WIDTH, ROAD_HALF_WIDTH, WATER_LEVEL } from '../config';
import { mulberry32 } from '../core/random';
import type { HeightField } from '../terrain/heightField';
import type { RoadField } from '../terrain/roadField';
import type { TrackModel } from '../track/trackModel';

/** The track is split into this many stretches, so that plants out of sight are not drawn. */
const BATCHES = 4;
const NEAREST = ROAD_HALF_WIDTH + CURB_WIDTH + 2, FARTHEST = 60, STEEPEST = 0.6;
type Kind = { name: string; per: number; /** Closest to the road it may stand. */ from?: number; shape: () => BufferGeometry; scale: [number, number]; colour: (r: () => number, c: Color) => Color };

/** Flat triangles with one colour per corner, all facing up so the light on them is even. */
function triangles(points: number[], colours: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.setAttribute('color', new Float32BufferAttribute(colours, 3));
  g.setAttribute('normal', new Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

/** Five blades fanning out, darker at the root. */
function tuft(): BufferGeometry {
  const points: number[] = [], colours: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), tall = 0.45 + (i % 3) * 0.12;
    points.push(x * 0.1 - z * 0.09, -0.05, z * 0.1 + x * 0.09, x * 0.1 + z * 0.09, -0.05, z * 0.1 - x * 0.09, x * 0.42, tall, z * 0.42);
    colours.push(0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 1.35, 1.35, 1.1);
  }
  return triangles(points, colours);
}

/** Four little six-sided blooms at different heights. */
function blooms(): BufferGeometry {
  const points: number[] = [], colours: number[] = [];
  for (const [cx, y, cz] of [[0, 0.55, 0], [0.45, 0.4, 0.2], [-0.3, 0.45, 0.4], [-0.15, 0.35, -0.45]]) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2, b = ((i + 1) / 4) * Math.PI * 2;
      points.push(cx, y + 0.04, cz, cx + Math.cos(b) * 0.17, y, cz + Math.sin(b) * 0.17, cx + Math.cos(a) * 0.17, y, cz + Math.sin(a) * 0.17);
      colours.push(1.3, 1.3, 1.1, 1, 1, 1, 1, 1, 1);
    }
  }
  return triangles(points, colours);
}

/** A low clump of faceted balls. */
function bush(): BufferGeometry {
  const g = mergeGeometries([
    new IcosahedronGeometry(0.8, 0).translate(0, 0.45, 0),
    new IcosahedronGeometry(0.55, 0).translate(0.75, 0.3, 0.2),
    new IcosahedronGeometry(0.5, 0).translate(-0.65, 0.3, -0.25),
  ])!;
  const p = g.getAttribute('position');
  g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [0.8, 1, 1.2][p.getY(i) < 0.35 ? 0 : p.getY(i) < 0.8 ? 1 : 2]).flatMap((v) => [v, v, v]), 3));
  return g;
}

const BLOOM_COLOURS = [0xffffff, 0xffd23f, 0xff7fb6, 0xb08cff, 0xff8a4c];
const KINDS: Kind[] = [
  { name: 'grass', per: 2400, shape: tuft, scale: [0.6, 1.1], colour: (r, c) => c.setHSL(0.24 + r() * 0.05, 0.58, 0.5 + r() * 0.08, SRGBColorSpace) },
  { name: 'flowers', per: 500, shape: blooms, scale: [1.1, 1.7], colour: (r, c) => c.set(BLOOM_COLOURS[Math.floor(r() * BLOOM_COLOURS.length)]) },
  // behind the walls, 23 m from the centre, as a bush is solid-looking
  { name: 'bush', per: 85, from: 25.5, shape: bush, scale: [0.6, 1.4], colour: (r, c) => c.setHSL(0.28 + r() * 0.08, 0.55, 0.28 + r() * 0.08, SRGBColorSpace) },
];

/** Grass tufts, flowers and bushes on the ground beside the road. */
export function createMeadow(track: TrackModel, heights: HeightField, road: RoadField, seed: number): Group {
  const group = new Group();
  group.name = 'meadow';
  const rng = mulberry32(seed ^ 0x9a55), length = track.samples.length;
  const matrix = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), at = new Vector3(), size = new Vector3(), colour = new Color();
  for (const kind of KINDS) {
    const from = kind.from ?? NEAREST;
    const shape = kind.shape(), material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    for (let batch = 0; batch < BATCHES; batch++) {
      const mesh = new InstancedMesh(shape, material, kind.per);
      let placed = 0, clump = { index: 0, offset: 0 };
      for (let tries = 0; tries < kind.per * 6 && placed < kind.per; tries++) {
        // plants grow in clumps of about eight, thicker near the road
        if (tries % 8 === 0) clump = {
          index: Math.floor(((batch + rng()) / BATCHES) * length),
          offset: (rng() < 0.5 ? -1 : 1) * (from + (FARTHEST - from) * rng() ** 1.7),
        };
        const s = track.samples[clump.index], spread = () => (rng() - 0.5) * 7;
        const x = s.pos.x + s.normal.x * clump.offset + spread(), z = s.pos.z + s.normal.z * clump.offset + spread();
        const scale = kind.scale[0] + rng() * (kind.scale[1] - kind.scale[0]), turn = rng() * Math.PI * 2;
        if (road.distance(x, z) < from) continue;
        const y = heights.heightAt(x, z);
        if (y < WATER_LEVEL + 1.4 || heights.slopeAt(x, z) > STEEPEST) continue;
        mesh.setMatrixAt(placed, matrix.compose(at.set(x, y, z), q.setFromAxisAngle(up, turn), size.setScalar(scale)));
        mesh.setColorAt(placed, kind.colour(rng, colour));
        placed++;
      }
      mesh.count = placed;
      mesh.name = `${kind.name}-${batch}`;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
  return group;
}
