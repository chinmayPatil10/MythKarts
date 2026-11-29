import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group,
  IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Shape,
  SRGBColorSpace, Texture, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CURB_WIDTH, PALETTE, ROAD_HALF_WIDTH, WATER_LEVEL } from '../config';
import { mulberry32 } from '../core/random';
import type { HeightField } from '../terrain/heightField';
import type { RoadField } from '../terrain/roadField';
import { OLYMPUS_POINTS, SUMMIT_POINT_INDEX } from '../track/olympus';
import type { TrackModel } from '../track/trackModel';
import { scatter, type Placement } from './scatter';

/** Trees, rocks and billboards stand behind the walls (23 m from the centre), allowing for their size. */
export const TREE_RULES = { minRoadDist: ROAD_HALF_WIDTH + 18, maxSlope: 0.5, maxHeight: 180, minHeight: WATER_LEVEL + 2 };
export const ROCK_RULES = { minRoadDist: ROAD_HALF_WIDTH + 20, maxSlope: 2, maxHeight: 400, minHeight: WATER_LEVEL + 0.5 };
const TREE_COUNT = 1500, ROCK_COUNT = 300;
const TEMPLE_SCALE = 1.5;

const mat = (color: number | string, extra: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) =>
  new MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra });

/** Merge geometries that may mix indexed and non-indexed sources. */
const merge = (parts: BufferGeometry[]) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  draw(ctx, w, h);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function createProps(track: TrackModel, h: HeightField, road: RoadField, seed: number): Group {
  const group = new Group();
  group.name = 'props';
  const rng = mulberry32(seed);
  group.add(...createTrees(scatter(h, road, rng, TREE_COUNT, TREE_RULES)));
  group.add(createRocks(scatter(h, road, rng, ROCK_COUNT, ROCK_RULES), rng));
  group.add(createSummitTemple(track, h, road));
  group.add(createStartArch(track));
  group.add(...createBillboards(track, h));
  return group;
}

/** One in this many trees is a round broadleaf; the rest are pines. */
const ROUND_EVERY = 3;

/** Three cones, each smaller and higher than the last. */
const pineShape = () => merge([
  new ConeGeometry(2.5, 3.4, 6, 1, true).translate(0, 3.2, 0),
  new ConeGeometry(2.0, 3.0, 6, 1, true).translate(0, 4.9, 0),
  new ConeGeometry(1.4, 2.7, 6, 1, true).translate(0, 6.6, 0),
]);
/** A clump of three faceted balls. */
const roundShape = () => merge([
  new IcosahedronGeometry(2.3, 0).translate(0, 3.9, 0),
  new IcosahedronGeometry(1.6, 0).translate(1.3, 3.2, 0.5),
  new IcosahedronGeometry(1.5, 0).translate(-1.0, 4.9, -0.4),
]);

function createTrees(spots: Placement[]): InstancedMesh[] {
  const trunkG = new CylinderGeometry(0.4, 0.5, 2.3, 6).translate(0, 0.85, 0); // base 0.3 m below ground
  const round = spots.filter((_, i) => i % ROUND_EVERY === 0), pines = spots.filter((_, i) => i % ROUND_EVERY !== 0);
  const trunks = new InstancedMesh(trunkG, mat('#8A6A4A'), spots.length);
  trunks.name = 'tree-trunks';
  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), s = new Vector3();
  const place = (t: Placement) => m.compose(p.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.rotY), s.setScalar(t.scale));
  spots.forEach((t, i) => trunks.setMatrixAt(i, place(t)));
  // each tree its own green; a separate sequence, so nothing else moves
  const shades = mulberry32(5), shade = new Color();
  const crowns = (name: string, shape: BufferGeometry, at: Placement[], hue: number, light: number) => {
    const leaves = new InstancedMesh(shape, mat('#FFFFFF'), at.length);
    leaves.name = name;
    at.forEach((t, i) => {
      leaves.setMatrixAt(i, place(t));
      leaves.setColorAt(i, shade.setHSL(hue + shades() * 0.1, 0.5 + shades() * 0.15, light + shades() * 0.12, SRGBColorSpace));
    });
    return leaves;
  };
  const all = [trunks, crowns('tree-leaves', pineShape(), pines, 0.28, 0.24), crowns('tree-round', roundShape(), round, 0.22, 0.34)];
  for (const im of all) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); }
  return all;
}

/** A boulder: a faceted ball with every corner pushed in or out by its own amount. */
function boulderShape(): BufferGeometry {
  const g = new IcosahedronGeometry(1, 1), p = g.getAttribute('position'), v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // the push depends only on the place, so shared corners stay together
    const bump = Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.7 - v.y * 2.1);
    v.multiplyScalar(1 + bump * 0.28);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createRocks(spots: Placement[], rng: () => number): InstancedMesh {
  const rocks = new InstancedMesh(boulderShape(), mat(PALETTE.rock), spots.length);
  rocks.name = 'rocks';
  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), s = new Vector3();
  spots.forEach((r, i) => {
    const size = 1 + r.scale * 2;
    s.set(size * (0.8 + rng() * 0.4), size * (0.5 + rng() * 0.3), size * (0.8 + rng() * 0.4));
    m.compose(p.set(r.x, r.y + s.y * 0.35, r.z), q.setFromAxisAngle(up, r.rotY), s);
    rocks.setMatrixAt(i, m);
  });
  rocks.castShadow = true; rocks.receiveShadow = true; rocks.computeBoundingSphere();
  return rocks;
}

/** The spike's temple as one merged mesh, standing on a foundation that reaches into the slope. */
function templeGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [
    new BoxGeometry(22, 8, 14).translate(0, -3.25, 0), // foundation, mostly underground
    new BoxGeometry(20, 1.5, 12).translate(0, 0.75, 0),
    new BoxGeometry(21, 1.2, 13).translate(0, 10.1, 0),
  ];
  for (let i = 0; i < 6; i++) for (const z of [-4.5, 4.5]) parts.push(new CylinderGeometry(0.7, 0.8, 8, 10).translate(-7.5 + i * 3, 5.5, z));
  const sh = new Shape(); sh.moveTo(-6.6, 0); sh.lineTo(6.6, 0); sh.lineTo(0, 3.2); sh.lineTo(-6.6, 0);
  const roof = new ExtrudeGeometry(sh, { depth: 21, bevelEnabled: false });
  roof.translate(0, 0, -10.5); roof.rotateY(Math.PI / 2); roof.translate(0, 10.7, 0);
  roof.deleteAttribute('uv'); parts.forEach((g) => g.deleteAttribute('uv'));
  parts.push(roof);
  return merge(parts).scale(TEMPLE_SCALE, TEMPLE_SCALE, TEMPLE_SCALE);
}

function createSummitTemple(track: TrackModel, h: HeightField, road: RoadField): Mesh {
  const [sx, , sz] = OLYMPUS_POINTS[SUMMIT_POINT_INDEX];
  const sample = track.samples[track.nearestIndex(sx, sz)];
  const clearance = ROAD_HALF_WIDTH + CURB_WIDTH + 12 + 11 * TEMPLE_SCALE; // shoulder + half the temple's length
  // pick the side of the road with the gentler ground that is also clear of other road passes
  let best: { x: number; z: number; score: number } | null = null;
  for (const side of [1, -1]) for (const extra of [0, 10, 20]) {
    const x = sample.pos.x + sample.normal.x * side * (clearance + extra), z = sample.pos.z + sample.normal.z * side * (clearance + extra);
    if (road.distance(x, z) < clearance - 1) continue;
    const score = h.slopeAt(x, z) + extra * 0.01;
    if (!best || score < best.score) best = { x, z, score };
  }
  const spot = best ?? { x: sample.pos.x + sample.normal.x * clearance, z: sample.pos.z + sample.normal.z * clearance };
  const temple = new Mesh(templeGeometry(), mat('#FFF7E6'));
  temple.name = 'summit-temple';
  temple.position.set(spot.x, h.heightAt(spot.x, spot.z), spot.z);
  // long side faces the road
  temple.lookAt(new Vector3(sample.pos.x, temple.position.y, sample.pos.z));
  temple.castShadow = true; temple.receiveShadow = true;
  return temple;
}

/** Navy/white checks, 16 across, square cells. */
function checker(g: CanvasRenderingContext2D, w: number, h: number) {
  const cols = 16, cell = w / cols, rows = Math.max(1, Math.round(h / cell));
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    g.fillStyle = (x + y) % 2 ? '#1D2B53' : '#FFFFFF'; g.fillRect(x * cell, y * cell, cell + 1, cell + 1);
  }
}

function createStartArch(track: TrackModel): Group {
  const s = track.samples[0];
  const arch = new Group();
  arch.name = 'start-arch';
  const span = ROAD_HALF_WIDTH + 2;
  const posts = merge([-1, 1].map((k) => new CylinderGeometry(0.6, 0.6, 9, 8).translate(k * span, 4.5, 0)));
  const postMesh = new Mesh(posts, mat('#FFF7E6')); postMesh.castShadow = true; arch.add(postMesh);
  const tex = canvasTexture(256, 32, checker);
  const banner = new Mesh(new BoxGeometry(ROAD_HALF_WIDTH * 2 + 5, 2, 1), tex ? new MeshStandardMaterial({ map: tex }) : mat(PALETTE.sun));
  banner.position.y = 9; banner.castShadow = true; arch.add(banner);
  const lineTex = canvasTexture(256, 32, checker);
  const line = new Mesh(new PlaneGeometry(ROAD_HALF_WIDTH * 2, 2).rotateX(-Math.PI / 2),
    lineTex ? new MeshStandardMaterial({ map: lineTex }) : mat(PALETTE.snow));
  line.position.y = 0.06; arch.add(line);
  arch.position.copy(s.pos);
  arch.lookAt(s.pos.clone().add(s.tangent.clone().setY(0))); // local +X = left of travel, so posts straddle the road
  return arch;
}

const BRANDS: [string, string, string][] = [
  ['HERMES EXPRESS', 'delivered before you blink', '#FFD23F'],
  ['VALHALLA ENERGY', 'drink like a god', '#FF6B35'],
  ['OLYMPUS PIZZA', 'twelve toppings, one for each god', '#8AC926'],
  ['ATLAS MOVERS', 'we carry the world', '#3A86FF'],
];
const BILLBOARD_LAP_FRACTIONS = [0.06, 0.3, 0.55, 0.72];
/** Far enough that the 14 m panels stay behind the walls. */
const BILLBOARD_OUT = 31;
/** Height difference from the road that still reads well, and how far to look for such ground. */
const LEVEL_ENOUGH = 2.5, SEARCH_SAMPLES = 120;

function drawBrand(g: CanvasRenderingContext2D, w: number, h: number, [title, tag, bg]: [string, string, string]) {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1D2B53'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#1D2B53'; g.textAlign = 'center';
  g.font = '700 60px Fredoka, Arial'; g.fillText(title, w / 2, 100);
  g.font = '500 32px Fredoka, Arial'; g.fillText(tag, w / 2, 152);
}

/**
 * A place behind the wall, near sample `index`, where the ground is close to road height so
 * the board can be seen: the planned spot and side if they are level enough, else the
 * nearest level one along the track.
 */
function billboardSpot(track: TrackModel, h: HeightField, index: number, preferred: number) {
  const n = track.samples.length;
  let best = { x: 0, y: 0, z: 0, index, side: preferred, score: Infinity };
  for (let off = 0; off <= SEARCH_SAMPLES; off += 2) {
    for (const along of off ? [off, -off] : [0]) {
      for (const side of [preferred, -preferred]) {
        const at = (index + along + n) % n, s = track.samples[at];
        const x = s.pos.x + s.normal.x * side * BILLBOARD_OUT, z = s.pos.z + s.normal.z * side * BILLBOARD_OUT;
        // another stretch of road must not be closer than the wall, nor the board in water
        const near = track.samples[track.nearestIndex(x, z)], y = h.heightAt(x, z);
        if (Math.hypot(near.pos.x - x, near.pos.z - z) < BILLBOARD_OUT - 1 || y < WATER_LEVEL + 1) continue;
        const rise = Math.abs(y - near.pos.y);
        if (rise <= LEVEL_ENOUGH) return { x, y, z, index: at, side };
        if (rise < best.score) best = { x, y, z, index: at, side, score: rise };
      }
    }
  }
  return best;
}

function createBillboards(track: TrackModel, h: HeightField): Group[] {
  const n = track.samples.length;
  const frameMat = mat(PALETTE.ink);
  const frameGeo = merge([
    new BoxGeometry(14, 5.5, 0.5).translate(0, 6, -0.05),
    new BoxGeometry(0.5, 4, 0.5).translate(-5, 2, -0.3),
    new BoxGeometry(0.5, 4, 0.5).translate(5, 2, -0.3),
  ]);
  return BILLBOARD_LAP_FRACTIONS.map((f, k) => {
    const i = Math.floor(n * f), side = k % 2 ? 1 : -1, brand = BRANDS[k];
    const tex = canvasTexture(512, 200, (g, w, hh) => drawBrand(g, w, hh, brand));
    if (tex && typeof document !== 'undefined' && document.fonts) {
      // redraw once Fredoka arrives (it may load after the scene is built)
      document.fonts.load('700 60px Fredoka').then(() => {
        const c = tex.image as HTMLCanvasElement; drawBrand(c.getContext('2d')!, c.width, c.height, brand); tex.needsUpdate = true;
      }, () => undefined);
    }
    const b = new Group();
    b.name = `billboard-${k}`;
    const frame = new Mesh(frameGeo, frameMat); frame.castShadow = true; b.add(frame);
    const face = new Mesh(new PlaneGeometry(13.4, 5), tex ? new MeshStandardMaterial({ map: tex }) : mat(new Color(brand[2]).getHex()));
    face.position.set(0, 6, 0.21); b.add(face);
    const spot = billboardSpot(track, h, i, side);
    b.position.set(spot.x, spot.y, spot.z);
    const back = track.samples[(spot.index - 40 + n) % n];
    b.lookAt(new Vector3(back.pos.x + back.normal.x * spot.side * 2, b.position.y, back.pos.z + back.normal.z * spot.side * 2));
    return b;
  });
}
