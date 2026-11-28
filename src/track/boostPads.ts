import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial, DoubleSide, Vector3 } from 'three';
import { PAD_HALF_LENGTH, PAD_HALF_WIDTH, padSamples } from '../drive/pads';
import type { TrackModel } from './trackModel';

const ORANGE = 0xffb13b, WHITE = 0xffffff;
const LIFT = 0.07, WIDTH = PAD_HALF_WIDTH - 0.05;

/** Orange pads with two white chevrons pointing along the road, all one mesh. */
export function createBoostPads(track: TrackModel): Mesh {
  const position: number[] = [], colours: number[] = [], colour = new Color();
  for (const pad of padSamples(track)) {
    /** A point `along` metres from the pad's middle and `across` metres left, just above the road. */
    const at = (along: number, across: number, lift: number): Vector3 => {
      const p = track.pointAt(pad.dist + along), t = track.tangentAt(pad.dist + along);
      const flat = Math.hypot(t.x, t.z);
      return p.add(new Vector3((t.z / flat) * across, lift, (-t.x / flat) * across));
    };
    const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, hex: number) => {
      colour.setHex(hex);
      for (const v of [a, b, c, a, c, d]) { position.push(v.x, v.y, v.z); colours.push(colour.r, colour.g, colour.b); }
    };
    // the base follows the road a metre at a time
    for (let a = -PAD_HALF_LENGTH; a < PAD_HALF_LENGTH; a++)
      quad(at(a, -WIDTH, LIFT), at(a + 1, -WIDTH, LIFT), at(a + 1, WIDTH, LIFT), at(a, WIDTH, LIFT), ORANGE);
    for (const start of [-3.5, 0.5]) for (const side of [1, -1])
      quad(at(start, side * 2.4, LIFT + 0.01), at(start + 1.2, side * 2.4, LIFT + 0.01), at(start + 3, 0, LIFT + 0.01), at(start + 1.8, 0, LIFT + 0.01), WHITE);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  mesh.name = 'boost-pads';
  return mesh;
}
