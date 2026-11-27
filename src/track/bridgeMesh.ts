import {
  BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Matrix4, Mesh,
  MeshStandardMaterial, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CURB_WIDTH, PALETTE, ROAD_HALF_WIDTH } from '../config';
import type { HeightField } from '../terrain/heightField';
import { bridgeSpan, type WaterModel } from '../terrain/water';
import type { TrackModel, TrackSample } from './trackModel';

const DECK_EDGE = ROAD_HALF_WIDTH + CURB_WIDTH + 0.4; // 11 m
const DECK_TOP = -0.05, DECK_BOTTOM = -1.2;
const LIP = { inner: ROAD_HALF_WIDTH + CURB_WIDTH, top: 0.25 };
const RAIL = { lateral: DECK_EDGE - 0.2, half: 0.1, bottom: 1.15, top: 1.3 };
const POST = { size: 0.25, height: 1.1, every: 3 };
const PIER = { radius: 0.9, lateral: 6, every: 16, endClear: 6 };
const ABUTMENT_LENGTH = 3;
/** Extra samples of deck beyond the span at each end. */
const OVERHANG = 3;

/**
 * A closed rectangular tube following the samples: lateral `a..b`, heights
 * `bottom..top` relative to each sample's road height. Non-indexed.
 */
function boxRibbon(samples: TrackSample[], a: number, b: number, bottom: number, top: number): BufferGeometry {
  const pos: number[] = [];
  const corner = (s: TrackSample, lat: number, dy: number) => [s.pos.x + s.normal.x * lat, s.pos.y + dy, s.pos.z + s.normal.z * lat];
  const quad = (p: number[][]) => pos.push(...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]);
  for (let i = 0; i < samples.length - 1; i++) {
    const s = samples[i], t = samples[i + 1];
    const ring = (lat: number, dy: number) => [corner(s, lat, dy), corner(t, lat, dy)];
    const [aTop0, aTop1] = ring(a, top), [bTop0, bTop1] = ring(b, top), [aBot0, aBot1] = ring(a, bottom), [bBot0, bBot1] = ring(b, bottom);
    quad([aTop0, aTop1, bTop1, bTop0]); // top
    quad([aBot0, bBot0, bBot1, aBot1]); // underside
    quad([aBot0, aBot1, aTop1, aTop0]); // side a
    quad([bBot0, bTop0, bTop1, bBot1]); // side b
  }
  for (const s of [samples[0], samples[samples.length - 1]]) // end caps
    quad([corner(s, a, bottom), corner(s, b, bottom), corner(s, b, top), corner(s, a, top)]);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Places geometry in the sample's frame: X = left normal, Y = up, Z = direction of travel. */
function atSample(g: BufferGeometry, s: TrackSample, lateral: number, y: number): BufferGeometry {
  const fwd = new Vector3(s.tangent.x, 0, s.tangent.z).normalize();
  const m = new Matrix4().makeBasis(s.normal, new Vector3(0, 1, 0), fwd);
  m.setPosition(s.pos.x + s.normal.x * lateral, y, s.pos.z + s.normal.z * lateral);
  return g.applyMatrix4(m);
}

const prep = (g: BufferGeometry) => {
  const out = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(out.attributes)) if (name !== 'position' && name !== 'normal') out.deleteAttribute(name);
  return out;
};
const mesh = (parts: BufferGeometry[], color: number, name: string) => {
  const m = new Mesh(mergeGeometries(parts.map(prep))!, new MeshStandardMaterial({ color, flatShading: true, roughness: 0.7, side: DoubleSide }));
  m.name = name; m.castShadow = true; m.receiveShadow = true;
  return m;
};

/** Toybox bridge carrying the road over the river: orange girders, white railings, cream piers and abutments. */
export function createBridge(track: TrackModel, h: HeightField, water: WaterModel): Group {
  const span = bridgeSpan(track, water);
  const n = track.samples.length;
  const deckSamples: TrackSample[] = [];
  for (let i = span.start - OVERHANG; i <= span.end + OVERHANG; i++) deckSamples.push(track.samples[((i % n) + n) % n]);

  const orange: BufferGeometry[] = [boxRibbon(deckSamples, -DECK_EDGE, DECK_EDGE, DECK_BOTTOM, DECK_TOP)];
  const white: BufferGeometry[] = [];
  const cream: BufferGeometry[] = [];
  for (const side of [1, -1]) {
    const [a, b] = side > 0 ? [LIP.inner, DECK_EDGE] : [-DECK_EDGE, -LIP.inner];
    orange.push(boxRibbon(deckSamples, a, b, DECK_TOP, LIP.top));
    const r = side * RAIL.lateral;
    white.push(boxRibbon(deckSamples, r - RAIL.half, r + RAIL.half, RAIL.bottom, RAIL.top));
  }

  const step = track.length / n; // from sample counts, so a deck crossing the start line measures right
  const length = (deckSamples.length - 1) * step;
  const sampleAt = (along: number) => deckSamples[Math.min(deckSamples.length - 1, Math.round(along / step))];
  /** The deck frame at an exact distance, interpolated between the two samples around it. */
  const frameAt = (along: number): TrackSample => {
    const i = Math.min(deckSamples.length - 2, Math.floor(along / step)), f = along / step - i;
    const s = deckSamples[i], t = deckSamples[i + 1];
    return {
      pos: s.pos.clone().lerp(t.pos, f), tangent: s.tangent.clone().lerp(t.tangent, f).normalize(),
      normal: s.normal.clone().lerp(t.normal, f).normalize(), dist: along,
    };
  };
  for (let along = 0; along <= length + 1e-6; along += POST.every) {
    const s = frameAt(along);
    for (const side of [1, -1])
      white.push(atSample(new BoxGeometry(POST.size, POST.height, POST.size), s, side * RAIL.lateral, s.pos.y + LIP.top + POST.height / 2 - 0.1));
  }

  for (let along = PIER.endClear + OVERHANG * 2; along <= length - PIER.endClear - OVERHANG * 2; along += PIER.every) {
    const s = sampleAt(along);
    for (const side of [1, -1]) {
      const x = s.pos.x + s.normal.x * side * PIER.lateral, z = s.pos.z + s.normal.z * side * PIER.lateral;
      const bottom = h.heightAt(x, z) - 1, top = s.pos.y + DECK_BOTTOM;
      if (top - bottom < 0.5) continue;
      cream.push(atSample(new CylinderGeometry(PIER.radius, PIER.radius * 1.15, top - bottom, 12), s, side * PIER.lateral, (top + bottom) / 2));
    }
  }

  // An abutment at each bank: the first sample in from each deck end where the ground drops below the deck.
  const groundUnder = (s: TrackSample) => {
    const fwd = new Vector3(s.tangent.x, 0, s.tangent.z).normalize();
    return Math.min(...[-ABUTMENT_LENGTH / 2, 0, ABUTMENT_LENGTH / 2].flatMap((along) => [-DECK_EDGE, 0, DECK_EDGE].map((lat) =>
      h.heightAt(s.pos.x + s.normal.x * lat + fwd.x * along, s.pos.z + s.normal.z * lat + fwd.z * along))));
  };
  const isOpen = (s: TrackSample) => groundUnder(s) < s.pos.y + DECK_BOTTOM;
  for (const s of new Set([deckSamples.find(isOpen), [...deckSamples].reverse().find(isOpen)])) {
    if (!s) continue;
    const top = s.pos.y + DECK_BOTTOM, bottom = groundUnder(s) - 1;
    cream.push(atSample(new BoxGeometry(DECK_EDGE * 2, top - bottom, ABUTMENT_LENGTH), s, 0, (top + bottom) / 2));
  }

  const group = new Group();
  group.name = 'bridge';
  group.add(mesh(orange, PALETTE.orange, 'bridge-orange'), mesh(white, 0xffffff, 'bridge-white'));
  if (cream.length) group.add(mesh(cream, 0xfff7e6, 'bridge-cream'));
  return group;
}
