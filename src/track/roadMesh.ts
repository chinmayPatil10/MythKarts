import {
  BufferGeometry, CanvasTexture, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  RepeatWrapping, SRGBColorSpace, Texture,
} from 'three';
import { CURB_WIDTH, PALETTE, ROAD_HALF_WIDTH } from '../config';
import type { TrackModel } from './trackModel';

/**
 * Ribbon between lateral offsets `inner` and `outer` (+ = left of travel, inner < outer),
 * each vertex at its sample's height + `lift`. Closed: the last row repeats sample 0
 * so the texture runs continuously, with uv.v = distance / vScale.
 */
export function buildRoadGeometry(track: TrackModel, inner: number, outer: number, lift: number, vScale: number): BufferGeometry {
  const { samples, length } = track, n = samples.length;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const s = samples[i % n], d = i === n ? length : s.dist, y = s.pos.y + lift;
    pos.push(s.pos.x + s.normal.x * inner, y, s.pos.z + s.normal.z * inner);
    pos.push(s.pos.x + s.normal.x * outer, y, s.pos.z + s.normal.z * outer);
    uv.push(0, d / vScale, 1, d / vScale);
    if (i < n) { const j = i * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): Texture | null {
  if (typeof document === 'undefined') return null; // headless (tests)
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  draw(ctx, w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** Fixed-seed speckle so the asphalt looks the same every load. */
function speckle(g: CanvasRenderingContext2D, w: number, h: number) {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? '#555976' : '#676C8D'; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }
}

type Stripe = { x: number; width: number };
/** Where the painted edge lines and the worn tyre tracks run across a road texture `w` pixels wide. */
export const roadMarkings = (w: number): { lines: Stripe[]; worn: Stripe[] } => ({
  lines: [{ x: w * 0.025, width: w * 0.02 }, { x: w * 0.955, width: w * 0.02 }],
  worn: [{ x: w * 0.26, width: w * 0.12 }, { x: w * 0.62, width: w * 0.12 }],
});

/** Asphalt road with edge lines, worn tracks and a centre dash, plus red/white curbs on both sides. */
export function createRoadMeshes(track: TrackModel): Group {
  const roadTex = canvasTexture(128, 256, (g, w, h) => {
    g.fillStyle = hex(PALETTE.track); g.fillRect(0, 0, w, h);
    const { lines, worn } = roadMarkings(w);
    g.fillStyle = 'rgba(29,43,83,0.14)';
    for (const s of worn) g.fillRect(s.x, 0, s.width, h);
    speckle(g, w, h);
    g.fillStyle = '#FFFFFF'; g.fillRect(w / 2 - 2.5, 0, 5, h * 0.45);
    for (const s of lines) g.fillRect(s.x, 0, s.width, h);
  });
  const curbTex = canvasTexture(32, 64, (g, w, h) => {
    g.fillStyle = '#FF5A5F'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#FFFFFF'; g.fillRect(0, h / 2, w, h / 2);
  });
  const roadMat = new MeshStandardMaterial({ map: roadTex, color: roadTex ? 0xffffff : PALETTE.track, roughness: 0.95 });
  const curbMat = new MeshStandardMaterial({ map: curbTex, color: curbTex ? 0xffffff : 0xff5a5f, roughness: 0.7 });
  const outer = ROAD_HALF_WIDTH + CURB_WIDTH;
  const group = new Group();
  group.name = 'road';
  const add = (g: BufferGeometry, m: MeshStandardMaterial, name: string) => {
    const mesh = new Mesh(g, m); mesh.receiveShadow = true; mesh.name = name; group.add(mesh);
  };
  add(buildRoadGeometry(track, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.02, 12), roadMat, 'road-surface');
  add(buildRoadGeometry(track, ROAD_HALF_WIDTH, outer, 0.05, 4), curbMat, 'curb-left');
  add(buildRoadGeometry(track, -outer, -ROAD_HALF_WIDTH, 0.05, 4), curbMat, 'curb-right');
  return group;
}
