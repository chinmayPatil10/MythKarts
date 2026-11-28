/**
 * THROWAWAY SPIKE: twelve rough karts (four per era) shown on the real track.
 * +Z is forward, +Y up, metres. Not for main.
 */
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CapsuleGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry,
  ExtrudeGeometry, Float32BufferAttribute, Group, Material, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  PerspectiveCamera, Quaternion, Scene, Shape, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { World } from '../world/world';

const INK = 0x1d2b53, ORANGE = 0xff6b35, SUN = 0xffd23f, WHITE = 0xffffff, CREAM = 0xfff7e6, BLACK = 0x26262e;
const GOLD = 0xffb703, RED = 0xe5383b, BLUE = 0x3a86ff, CYAN = 0x5ce1e6, STEEL = 0x9aa3bd, SKIN = 0xf2b48c;
const GREEN = 0x57c84d, PURPLE = 0x8e5bd9, PINK = 0xff5fa2, BROWN = 0x9a5b34, TEAL = 0x1fb5a8, SEA = 0x2a6fdb;

type G = BufferGeometry;
type P3 = [number, number, number];

/** Set while a distant version of a kart is being modelled: far fewer faces. */
let low = false;
const fewer = (n: number, min: number) => (low ? Math.max(min, Math.round(n * 0.42)) : n);
const sphereG = (r: number, w = 12, h = 8, phiStart?: number, phiLength?: number, thetaStart?: number, thetaLength?: number) =>
  new SphereGeometry(r, fewer(w, 5), fewer(h, 3), phiStart, phiLength, thetaStart, thetaLength);
const cylG = (top: number, bottom: number, height: number, seg = 12, rows?: number, open?: boolean, start?: number, length?: number) =>
  new CylinderGeometry(top, bottom, height, fewer(seg, 6), rows, open, start, length);
const torusG = (r: number, tubeR: number, radial: number, around: number, arc?: number) =>
  new TorusGeometry(r, tubeR, fewer(radial, 3), fewer(around, 8), arc);

/** Flattens a geometry to position, normal, colour and swing so a whole kart merges into one draw call. */
function paint(g: G, color: number): G {
  const out = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(out.attributes)) if (name !== 'position' && name !== 'normal') out.deleteAttribute(name);
  const c = new Color(color), n = out.getAttribute('position').count, data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(data, i * 3);
  out.setAttribute('color', new Float32BufferAttribute(data, 3));
  out.setAttribute('swing', new Float32BufferAttribute(new Float32Array(n * 4), 4));
  return out;
}

/** Marks parts that swing around a sideways axle at (pivotY, pivotZ): animal legs. */
function swing(g: G, amount: number, phase: number, pivotY: number, pivotZ: number): G {
  const a = g.getAttribute('swing');
  for (let i = 0; i < a.count; i++) a.setXYZW(i, amount, phase, pivotY, pivotZ);
  return g;
}

/** Rounded box. */
function box(w: number, h: number, d: number, x: number, y: number, z: number, c: number, rx = 0, rz = 0, ry = 0): G {
  const r = Math.min(w, h, d) * 0.38;
  return paint((low ? new BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, r)).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), c);
}
const ball = (r: number, x: number, y: number, z: number, c: number, sx = 1, sy = 1, sz = 1) =>
  // small balls (eyes, hubs, lamps) need far fewer faces than heads and bodies
  paint(sphereG(r, r < 0.16 ? 8 : 12, r < 0.16 ? 5 : 8).scale(sx, sy, sz).translate(x, y, z), c);
/** Cylinder along Z. */
const tube = (r0: number, r1: number, len: number, x: number, y: number, z: number, c: number, seg = 10) =>
  paint(cylG(r0, r1, len, seg).rotateX(Math.PI / 2).translate(x, y, z), c);

/** Stretches a Y-aligned geometry of length `len` between two points. */
function between(a: P3, b: P3, make: (len: number) => G, color: number): G {
  const from = new Vector3(...a), dir = new Vector3(...b).sub(from), len = dir.length();
  const g = make(len);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()));
  const mid = from.add(new Vector3(...b)).multiplyScalar(0.5);
  return paint(g.translate(mid.x, mid.y, mid.z), color);
}
/** Capsule from a to b. */
const limb = (a: P3, b: P3, r: number, c: number) => between(a, b, (len) => new CapsuleGeometry(r, len, low || r < 0.1 ? 1 : 2, low ? 4 : r < 0.1 ? 5 : 8), c);
/** Cone with its base at a and tip at b. */
const horn = (a: P3, b: P3, r: number, c: number) => between(a, b, (len) => new ConeGeometry(r, len, low ? 4 : 8), c);

/** Side profile (z, y) pushed out to `width`, centred on X, with soft edges. */
function profile(points: [number, number][], width: number, color: number, x = 0): G {
  const s = new Shape();
  points.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  const bevel = Math.min(0.14, width * 0.3);
  const g = new ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: !low, bevelSize: bevel * 0.8, bevelThickness: bevel, bevelSegments: 1 });
  if (low) g.scale(1, 1, width / (width - bevel * 2));
  g.translate(0, 0, low ? -width / 2 : -(width - bevel * 2) / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
  return paint(g, color);
}

/** Lightning bolt decal on both sides. */
const bolts = (x: number, y: number, z: number, size: number, c: number) => [1, -1].map((side) =>
  profile([[-0.5, 0.05], [0.05, 0.28], [0.0, 0.06], [0.55, 0.12], [-0.05, -0.24], [0.02, -0.01]]
    .map(([pz, py]) => [z + pz * size, y + py * size] as [number, number]), 0.07, c, side * x));

type Style = 'greek' | 'racer' | 'astro';

/** A driver with a face, arms and hands reaching forward to `hands`. */
function driver(style: Style, suit: number, accent: number, y: number, z: number, hands = 0.72): G[] {
  const hy = y + 1.02;
  const parts = [
    ball(0.4, 0, y + 0.33, z, suit, 1, 1.05, 0.78),
    limb([0.34, y + 0.5, z], [0.24, y + 0.34, z + hands - 0.1], 0.095, suit), limb([-0.34, y + 0.5, z], [-0.24, y + 0.34, z + hands - 0.1], 0.095, suit),
    ball(0.12, 0.22, y + 0.33, z + hands, SKIN), ball(0.12, -0.22, y + 0.33, z + hands, SKIN),
    ball(0.38, 0, hy, z, SKIN),
    ball(0.085, 0.15, hy + 0.03, z + 0.32, WHITE, 1, 1.15, 0.6), ball(0.085, -0.15, hy + 0.03, z + 0.32, WHITE, 1, 1.15, 0.6),
    ball(0.045, 0.14, hy + 0.03, z + 0.375, INK), ball(0.045, -0.14, hy + 0.03, z + 0.375, INK),
    ball(0.055, 0, hy - 0.07, z + 0.38, SKIN),
    box(0.17, 0.045, 0.05, 0, hy - 0.18, z + 0.34, 0x8c3b2e),
  ];
  const cap = (color: number, r: number, sweep: number, tilt: number) =>
    paint(sphereG(r, 18, 10, 0, Math.PI * 2, 0, Math.PI * sweep).rotateX(tilt).translate(0, hy + 0.02, z - 0.02), color);
  if (style === 'greek') {
    parts.push(cap(accent, 0.43, 0.46, -0.45), box(0.07, 0.3, 0.08, 0, hy + 0.12, z + 0.42, accent));
    parts.push(box(0.12, 0.36, 0.28, 0.37, hy - 0.08, z + 0.08, accent), box(0.12, 0.36, 0.28, -0.37, hy - 0.08, z + 0.08, accent));
    for (let i = 0; i < 8; i++) {
      const a = -1.35 + i * 0.3;
      parts.push(box(0.13, 0.26, 0.17, 0, hy + Math.cos(a) * 0.52, z + Math.sin(a) * 0.52, suit === RED ? SUN : RED, a));
    }
  } else if (style === 'racer') {
    parts.push(cap(accent, 0.45, 0.47, -0.5), box(0.14, 0.1, 0.7, 0, hy + 0.43, z - 0.05, WHITE));
    parts.push(paint(torusG(0.39, 0.035, 6, 16).rotateX(Math.PI / 2 - 0.25).translate(0, hy + 0.19, z), INK));
    for (const s of [1, -1]) parts.push(paint(torusG(0.105, 0.03, 6, 10).translate(s * 0.14, hy + 0.22, z + 0.37), INK));
  } else {
    parts.push(cap(accent, 0.43, 0.42, -0.65));
    parts.push(paint(torusG(0.4, 0.05, 6, 16).rotateX(Math.PI / 2).translate(0, hy - 0.34, z), STEEL));
    for (const s of [1, -1]) parts.push(ball(0.12, s * 0.4, hy, z, STEEL, 0.7, 1, 1));
    parts.push(limb([0.2, hy + 0.34, z], [0.3, hy + 0.66, z - 0.12], 0.025, STEEL), ball(0.07, 0.3, hy + 0.68, z - 0.12, accent));
  }
  return parts;
}

type Animal = { kind: 'horse' | 'bull'; coat: number; mane: number; hoof?: number; wings?: number; fin?: boolean };

/** A chunky toy horse or bull with swinging legs, centred on x. */
function animal(a: Animal, x: number, z: number, phase: number): G[] {
  const bull = a.kind === 'bull', hoof = a.hoof ?? BLACK;
  const at = (dx: number, y: number, dz: number): P3 => [x + dx, y, z + dz];
  const parts: G[] = [limb(at(0, 1.05, -0.5), at(0, 1.08, 0.45), bull ? 0.46 : 0.36, a.coat)];
  const legs: P3[] = [[0.24, 0.45, 0], [-0.24, 0.45, Math.PI * 0.8], [0.24, -0.52, Math.PI], [-0.24, -0.52, Math.PI * 1.8]];
  for (const [dx, dz, p] of legs) {
    const hipY = 0.92;
    for (const g of [limb(at(dx, hipY, dz), at(dx, 0.2, dz), bull ? 0.15 : 0.11, a.coat), paint(cylG(0.15, 0.17, 0.18, 10).translate(x + dx, 0.12, z + dz), hoof)])
      parts.push(swing(g, 0.55, p + phase, hipY, z + dz));
  }
  if (bull) {
    parts.push(ball(0.46, x, 1.36, z + 0.28, a.coat, 1, 0.8, 1));
    parts.push(limb(at(0, 1.2, 0.65), at(0, 1.3, 0.95), 0.3, a.coat), ball(0.34, x, 1.34, z + 1.12, a.coat, 1, 0.95, 1));
    parts.push(ball(0.22, x, 1.2, z + 1.4, 0xe3b8a0, 1.2, 0.85, 0.9));
    for (const s of [1, -1]) {
      parts.push(limb(at(s * 0.25, 1.55, 1.1), at(s * 0.55, 1.66, 1.12), 0.07, CREAM), horn(at(s * 0.52, 1.64, 1.12), at(s * 0.66, 2.05, 1.2), 0.09, CREAM));
      parts.push(ball(0.07, x + s * 0.17, 1.45, z + 1.4, WHITE), ball(0.04, x + s * 0.17, 1.45, z + 1.47, INK), ball(0.05, x + s * 0.09, 1.21, z + 1.6, INK));
    }
    parts.push(paint(torusG(0.09, 0.025, 6, 10).translate(x, 1.08, z + 1.57), GOLD));
    parts.push(limb(at(0, 1.25, -0.9), at(0, 0.7, -1.12), 0.05, a.coat), ball(0.12, x, 0.62, z - 1.14, a.mane));
  } else {
    parts.push(limb(at(0, 1.2, 0.55), at(0, 1.85, 0.9), 0.2, a.coat));
    parts.push(limb(at(0, 1.95, 0.92), at(0, 1.7, 1.3), 0.19, a.coat), ball(0.17, x, 1.67, z + 1.36, a.coat, 1, 0.9, 1));
    for (const s of [1, -1]) {
      parts.push(horn(at(s * 0.11, 2.05, 0.86), at(s * 0.16, 2.35, 0.82), 0.08, a.coat));
      parts.push(ball(0.065, x + s * 0.17, 2.0, z + 1.08, WHITE), ball(0.038, x + s * 0.2, 2.0, z + 1.13, INK), ball(0.035, x + s * 0.08, 1.7, z + 1.52, INK));
    }
    for (let i = 0; i < 5; i++) parts.push(ball(0.15, x, 2.08 - i * 0.2, z + 0.74 - i * 0.12, a.mane, 0.65, 1, 1));
    parts.push(limb(at(0, 1.25, -0.85), at(0, 0.75, -1.2), 0.15, a.mane));
    if (a.fin) for (let i = 0; i < 3; i++) parts.push(horn(at(0, 1.35, -0.4 + i * 0.35), at(0, 1.78, -0.55 + i * 0.35), 0.1, a.mane));
  }
  if (a.wings !== undefined) for (const s of [1, -1]) for (let i = 0; i < 4; i++)
    parts.push(limb(at(s * 0.3, 1.3, 0.15 - i * 0.12), at(s * (1.15 - i * 0.1), 2.15 - i * 0.28, -0.35 - i * 0.28), 0.085, a.wings));
  // collar
  parts.push(paint(torusG(bull ? 0.42 : 0.31, 0.06, 6, 13).rotateX(bull ? 0.1 : -0.55).translate(x, bull ? 1.18 : 1.32, z + (bull ? 0.62 : 0.6)), RED));
  return parts;
}

type Wheel = { x: number; y: number; z: number; geo: G; front: boolean };
type Era = 'Greek myth' | 'Toy classic' | 'Future';
type Design = { name: string; era: Era; body: G[]; wheels: Wheel[]; glow: G[]; glass: G[]; long?: boolean; pool?: number };

function tyre(radius: number, width: number, hub: number): G {
  const tread = radius * 0.28;
  return mergeGeometries([
    paint(torusG(radius - tread, tread, 6, 14).rotateY(Math.PI / 2).scale(width / (tread * 2), 1, 1), BLACK),
    paint(cylG(radius * 0.52, radius * 0.52, width * 0.82, 16).rotateZ(Math.PI / 2), hub),
    box(width * 0.92, radius * 0.8, radius * 0.16, 0, 0, 0, WHITE),
    box(width * 0.9, radius * 0.16, radius * 0.8, 0, 0, 0, WHITE),
    ball(radius * 0.18, 0, 0, 0, INK, width / radius, 1, 1),
  ])!;
}
function spokedWheel(radius: number, rim: number, spoke: number): G {
  const parts = [
    paint(torusG(radius - 0.09, 0.11, 6, 16).rotateY(Math.PI / 2), rim),
    paint(torusG(radius - 0.21, 0.05, 6, 16).rotateY(Math.PI / 2), spoke),
    paint(cylG(radius * 0.2, radius * 0.2, 0.36, 14).rotateZ(Math.PI / 2), GOLD),
    horn([0.18, 0, 0], [0.45, 0, 0], 0.09, GOLD), horn([-0.18, 0, 0], [-0.45, 0, 0], 0.09, GOLD),
  ];
  for (let i = 0; i < 4; i++) parts.push(box(0.1, (radius - 0.18) * 2, 0.1, 0, 0, 0, spoke, (i * Math.PI) / 4));
  return mergeGeometries(parts)!;
}
/** Four wheels: front pair then back pair, each given as [tyre, half track, radius, z]. */
function axles(front: [G, number, number, number], back: [G, number, number, number]): Wheel[] {
  return [front, back].flatMap(([geo, x, y, z], i) => [1, -1].map((s) => ({ x: s * x, y, z, geo, front: i === 0 })));
}

// ───────────────────────── Greek myth: chariots pulled by two animals ─────────────────────────

type ChariotLook = {
  name: string; hull: number; trim: number; floor: number; emblem: 'sun' | 'bolt' | 'wave' | 'spikes'; animals: Animal; suit: number; helmet: number; back: 'orb' | 'banner' | 'wings' | 'shell';
};

function chariot(l: ChariotLook): Design {
  const arc = (r: number, tubeR: number, y: number, c: number) =>
    paint(torusG(r, tubeR, 6, 18, Math.PI).rotateX(Math.PI / 2).scale(1, 1, 0.75).translate(0, y, 0.5), c);
  const wall = (r: number, inside: boolean, c: number) => {
    const g = cylG(r, r * 1.05, 0.95, 28, 1, true, -Math.PI / 2, Math.PI);
    if (inside) {
      const a = Array.from(g.index!.array); for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]]; g.setIndex(a);
      const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    }
    return paint(g.scale(1, 1, 0.75).translate(0, 1.0, 0.5), c);
  };
  const body: G[] = [
    wall(1.0, false, l.hull), wall(0.95, true, CREAM), arc(1.0, 0.1, 1.5, l.trim), arc(1.05, 0.08, 0.56, l.trim),
    box(2.1, 0.22, 2.1, 0, 0.5, -0.2, l.floor),
    ball(0.12, 1.0, 1.5, 0.5, GOLD), ball(0.12, -1.0, 1.5, 0.5, GOLD),
    // pole, yoke and reins out to the two animals
    limb([0, 0.55, 1.2], [0, 1.0, 3.5], 0.09, BROWN), limb([-0.8, 1.15, 3.75], [0.8, 1.15, 3.75], 0.07, BROWN),
    limb([0.22, 1.0, 0.65], [0.72, 1.62, 4.1], 0.022, BROWN), limb([-0.22, 1.0, 0.65], [-0.72, 1.62, 4.1], 0.022, BROWN),
    ...driver('greek', l.suit, l.helmet, 0.62, -0.1, 0.75),
    ...animal(l.animals, 0.78, 3.3, 0), ...animal(l.animals, -0.78, 3.3, 1.2),
  ];
  for (const s of [1, -1]) body.push(
    profile([[-1.2, 0.55], [0.55, 0.55], [0.55, 1.5], [0.1, 1.45], [-0.45, 1.0], [-1.15, 0.9]], 0.16, l.hull, s * 0.98),
    limb([s * 0.98, 1.5, 0.5], [s * 0.98, 0.95, -1.1], 0.07, l.trim));
  const front = 1.26;
  if (l.emblem === 'sun') {
    body.push(tube(0.28, 0.28, 0.12, 0, 1.03, front, SUN, 20));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; body.push(horn([Math.sin(a) * 0.27, 1.03 + Math.cos(a) * 0.27, front + 0.03], [Math.sin(a) * 0.55, 1.03 + Math.cos(a) * 0.55, front + 0.03], 0.075, SUN)); }
  } else if (l.emblem === 'bolt') {
    body.push(profile([[-0.3, 0.05], [0.1, 0.5], [0.02, 0.1], [0.3, 0.1], [-0.12, -0.45], [-0.02, -0.03]].map(([x, y]) => [x, y + 1.02] as [number, number]), 0.1, SUN).rotateY(-Math.PI / 2).translate(0, 0, front));
  } else if (l.emblem === 'wave') {
    for (let i = 0; i < 3; i++) body.push(paint(torusG(0.22, 0.06, 6, 10, Math.PI * 1.2).translate((i - 1) * 0.38, 0.9 + (i === 1 ? 0.22 : 0), front - (i === 1 ? 0 : 0.07)), WHITE));
  } else {
    for (let i = -2; i <= 2; i++) { const a = i * 0.42; body.push(horn([Math.sin(a), 1.05, 0.5 + Math.cos(a) * 0.75], [Math.sin(a) * 1.55, 1.05, 0.5 + Math.cos(a) * 1.25], 0.12, STEEL)); }
  }
  const glow: G[] = [];
  if (l.back === 'orb') {
    body.push(paint(cylG(0.4, 0.24, 0.45, 18).translate(0, 0.95, -1.28), GOLD));
    glow.push(ball(0.33, 0, 1.36, -1.28, 0xffd23f));
  } else if (l.back === 'banner') {
    for (const s of [1, -1]) body.push(limb([s * 0.75, 0.6, -1.15], [s * 0.75, 2.7, -1.3], 0.05, BROWN), box(0.5, 0.75, 0.07, s * 0.75, 2.25, -1.34, l.suit), horn([s * 0.75, 2.7, -1.3], [s * 0.75, 3.05, -1.32], 0.09, GOLD));
  } else if (l.back === 'wings') {
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) body.push(limb([s * 0.85, 0.85, -0.9], [s * (1.75 - i * 0.12), 2.2 - i * 0.3, -1.35 - i * 0.14], 0.1, i % 2 ? CREAM : WHITE));
  } else {
    for (let i = -3; i <= 3; i++) body.push(limb([0, 0.7, -1.15], [i * 0.28, 2.0 - Math.abs(i) * 0.14, -1.45], 0.13, i % 2 ? TEAL : CREAM));
    glow.push(ball(0.2, 0, 0.85, -1.38, CYAN));
  }
  const wheel = spokedWheel(0.82, l.trim === GOLD ? BROWN : l.trim, CREAM);
  const wheels: Wheel[] = [1, -1].map((s) => ({ x: s * 1.28, y: 0.82, z: -0.45, geo: wheel, front: false }));
  return { name: l.name, era: 'Greek myth', body, wheels, glow, glass: [], long: true };
}

const greek: (() => Design)[] = [
  () => chariot({ name: 'Helios Chariot', hull: GOLD, trim: RED, floor: CREAM, emblem: 'sun', suit: CREAM, helmet: GOLD, back: 'orb', animals: { kind: 'horse', coat: 0xf4d9a6, mane: ORANGE } }),
  () => chariot({ name: 'Ares Bull Chariot', hull: 0x9c2230, trim: STEEL, floor: 0x5b4a52, emblem: 'spikes', suit: BLACK, helmet: STEEL, back: 'banner', animals: { kind: 'bull', coat: 0x6a4a42, mane: BLACK } }),
  () => chariot({ name: 'Pegasus Chariot', hull: 0xf4f6ff, trim: GOLD, floor: 0xcfe0ff, emblem: 'bolt', suit: PURPLE, helmet: GOLD, back: 'wings', animals: { kind: 'horse', coat: WHITE, mane: 0xbcd4ff, hoof: GOLD, wings: 0xe8f0ff } }),
  () => chariot({ name: 'Poseidon Tide', hull: SEA, trim: TEAL, floor: CREAM, emblem: 'wave', suit: TEAL, helmet: 0x9fe8e0, back: 'shell', animals: { kind: 'horse', coat: 0x4fb8d8, mane: 0xd8fff8, hoof: SEA, fin: true } }),
];

// ───────────────────────── Toy classic ─────────────────────────

const steering = (y: number, z: number) => paint(torusG(0.24, 0.055, 6, 13).rotateX(-0.45).translate(0, y, z), INK);

const toy: (() => Design)[] = [
  () => {
    const body = [
      profile([[-1.45, 0.42], [1.55, 0.38], [1.9, 0.52], [1.5, 0.72], [0.8, 0.88], [0.45, 0.9], [0.25, 0.66], [-0.6, 0.66], [-0.85, 1.05], [-1.4, 0.98]], 1.35, ORANGE),
      box(0.55, 0.5, 1.7, 0.86, 0.58, -0.1, ORANGE), box(0.55, 0.5, 1.7, -0.86, 0.58, -0.1, ORANGE),
      ...bolts(1.16, 0.6, -0.1, 1.15, SUN),
      box(2.3, 0.22, 0.45, 0, 0.36, 1.88, INK), box(0.26, 0.1, 0.9, 0, 0.86, 1.1, SUN, 0.22), box(1.5, 0.2, 2.8, 0, 0.3, 0, INK),
      ball(0.16, 0.45, 0.68, 1.68, CREAM), ball(0.16, -0.45, 0.68, 1.68, CREAM),
      box(0.95, 0.5, 0.55, 0, 0.95, -1.1, STEEL),
      ...[1, -1].flatMap((s) => [
        tube(0.17, 0.23, 0.85, s * 0.34, 0.95, -1.62, STEEL), tube(0.12, 0.12, 0.08, s * 0.34, 0.95, -2.04, INK),
        limb([s * 0.55, 1.0, -1.35], [s * 0.6, 1.72, -1.5], 0.07, INK), box(0.14, 0.5, 0.68, s * 1.18, 1.76, -1.52, SUN),
      ]),
      box(2.3, 0.16, 0.62, 0, 1.76, -1.52, INK, -0.12),
      steering(0.93, 0.37),
      ...driver('racer', ORANGE, ORANGE, 0.6, -0.35),
    ];
    return { name: 'Bolt Racer', era: 'Toy classic', body, glow: [], glass: [], wheels: axles([tyre(0.45, 0.48, SUN), 1.2, 0.45, 1.2], [tyre(0.68, 0.76, SUN), 1.34, 0.68, -0.95]) };
  },
  () => {
    const body = [
      profile([[-1.4, 1.0], [1.5, 1.0], [1.7, 1.25], [1.35, 1.55], [0.6, 1.6], [0.35, 1.35], [-0.85, 1.35], [-1.4, 1.55]], 1.6, GREEN),
      box(1.2, 0.35, 2.7, 0, 0.88, 0, INK),
      ...[1, -1].flatMap((s) => [
        limb([s * 0.75, 1.45, -0.95], [s * 0.7, 2.65, -0.75], 0.09, STEEL), limb([s * 0.7, 2.65, -0.75], [s * 0.72, 1.55, 0.55], 0.08, STEEL),
        tube(0.14, 0.14, 1.0, s * 0.6, 1.75, -1.45, STEEL), ball(0.15, s * 0.5, 1.45, 1.62, CREAM),
      ]),
      limb([0.7, 2.65, -0.75], [-0.7, 2.65, -0.75], 0.09, STEEL),
      box(2.0, 0.28, 0.35, 0, 1.0, 1.8, STEEL),
      ...[-0.45, -0.15, 0.15, 0.45].map((x) => ball(0.14, x, 2.8, -0.75, SUN)),
      ...bolts(0.82, 1.28, 0.0, 0.95, WHITE),
      steering(1.58, 0.35),
      ...driver('racer', BLUE, GREEN, 1.25, -0.35),
    ];
    const big = tyre(0.85, 0.8, ORANGE);
    return { name: 'Monster Hopper', era: 'Toy classic', body, glow: [], glass: [], wheels: axles([big, 1.35, 0.85, 1.15], [big, 1.35, 0.85, -1.1]) };
  },
  () => {
    const body = [
      limb([0, 0.78, 0.65], [0, 0.72, 1.65], 0.52, RED), limb([0, 0.8, -1.2], [0, 0.8, -0.95], 0.62, RED),
      box(1.35, 0.5, 1.5, 0, 0.62, -0.35, RED), box(1.55, 0.14, 3.2, 0, 0.36, 0.1, INK),
      tube(0.36, 0.36, 0.12, 0, 0.74, 2.2, CREAM, 22), ...[-0.18, 0, 0.18].map((x) => box(0.05, 0.55, 0.06, x, 0.74, 2.28, STEEL)),
      ...[1, -1].flatMap((s) => [
        ball(0.2, s * 0.55, 1.05, 1.85, CREAM),
        paint(torusG(0.64, 0.13, 6, 13, Math.PI).rotateY(Math.PI / 2).translate(s * 1.18, 0.52, 1.25), CREAM),
        paint(torusG(0.72, 0.14, 6, 13, Math.PI).rotateY(Math.PI / 2).translate(s * 1.2, 0.58, -1.05), CREAM),
        box(0.4, 0.14, 1.2, s * 0.95, 0.45, 0.1, CREAM), limb([s * 0.7, 0.65, 0.6], [s * 0.7, 0.65, -0.9], 0.06, GOLD),
      ]),
      box(1.1, 0.35, 0.08, 0, 1.28, 0.62, 0xbde9ff, -0.35), limb([-0.55, 1.45, 0.56], [0.55, 1.45, 0.56], 0.035, GOLD),
      box(1.0, 0.7, 0.25, 0, 1.15, -0.95, BROWN, -0.15),
      steering(0.98, 0.32),
      ...driver('racer', CREAM, BROWN, 0.62, -0.35),
    ];
    return { name: 'Cherry Roadster', era: 'Toy classic', body, glow: [], glass: [], wheels: axles([tyre(0.52, 0.34, CREAM), 1.18, 0.52, 1.25], [tyre(0.58, 0.4, CREAM), 1.2, 0.58, -1.05]) };
  },
  () => {
    const body = [
      limb([0, 0.62, 2.7], [0, 0.72, 0.8], 0.26, PURPLE), box(1.0, 0.45, 1.9, 0, 0.66, -0.4, PURPLE), box(0.9, 0.16, 4.4, 0, 0.38, 0.6, INK),
      box(1.5, 0.1, 0.45, 0, 0.42, 2.9, SUN), horn([0, 0.62, 2.85], [0, 0.62, 3.4], 0.27, SUN),
      box(0.75, 0.6, 0.8, 0, 1.05, -1.25, STEEL),
      ...[1, -1].flatMap((s) => [0, 1, 2].map((i) => limb([s * 0.38, 1.1, -1.5 + i * 0.28], [s * 0.85, 1.55, -1.75 + i * 0.28], 0.09, STEEL))),
      ball(0.34, 0, 1.55, -1.2, SUN, 1, 0.7, 1.2),
      tube(0.1, 0.55, 0.9, 0, 0.85, -2.1, ORANGE), tube(0.42, 0.42, 0.1, 0, 0.85, -2.58, INK),
      ...bolts(0.53, 0.68, -0.4, 0.95, WHITE),
      steering(0.96, 0.22),
      ...driver('racer', PINK, PURPLE, 0.58, -0.45),
    ];
    return { name: 'Rocket Dragster', era: 'Toy classic', body, glow: [ball(0.3, 0, 0.85, -2.66, 0xffa531, 1, 1, 1.5)], glass: [], wheels: axles([tyre(0.34, 0.24, SUN), 0.72, 0.34, 2.35], [tyre(0.82, 0.85, SUN), 1.12, 0.82, -0.9]) };
  },
];

// ───────────────────────── Future: hovering craft with glass canopies ─────────────────────────

const canopy = (r: number, y: number, z: number, sz: number) =>
  paint(sphereG(r, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.15, sz).translate(0, y, z), 0xbfeaff);
const rim = (r: number, y: number, z: number, sz: number, c: number) =>
  paint(torusG(r, 0.09, 6, 18).rotateX(Math.PI / 2).scale(1, 1, sz).translate(0, y, z), c);
const ring = (r: number, tubeR: number, x: number, y: number, z: number, c: number) =>
  paint(torusG(r, tubeR, 6, 26).rotateX(Math.PI / 2).translate(x, y, z), c);

const future: (() => Design)[] = [
  () => {
    const spots: [number, number][] = [[0.98, 1.15], [-0.98, 1.15], [1.1, -1.15], [-1.1, -1.15]];
    const body = [
      ball(1, 0, 0.95, 0.25, BLUE, 1.12, 0.4, 2.5), ball(1, 0, 0.8, 0.2, INK, 1.18, 0.2, 2.3), ball(1, 0, 1.0, 1.2, WHITE, 0.28, 0.32, 1.4),
      rim(0.72, 1.27, -0.2, 1.25, STEEL),
      ...[1, -1].flatMap((s) => [
        tube(0.3, 0.42, 0.95, s * 0.55, 1.0, -2.0, STEEL), box(1.1, 0.1, 0.55, s * 1.45, 0.95, -0.75, WHITE, 0, s * 0.2), ball(0.15, s * 1.98, 1.08, -0.75, ORANGE),
      ]),
      profile([[-2.1, 1.1], [-1.15, 1.1], [-1.9, 2.3], [-2.35, 2.3]], 0.18, BLUE),
      ...driver('astro', WHITE, BLUE, 0.78, -0.3, 0.62),
      ...spots.map(([x, z]) => paint(cylG(0.46, 0.33, 0.26, 18).translate(x, 0.6, z), STEEL)),
    ];
    const glow = [
      ...spots.flatMap(([x, z]) => [ring(0.33, 0.085, x, 0.43, z, CYAN), ring(0.21, 0.045, x, 0.24, z, CYAN)]),
      ball(0.24, 0.55, 1.0, -2.5, CYAN, 1, 1, 1.6), ball(0.24, -0.55, 1.0, -2.5, CYAN, 1, 1, 1.6),
    ];
    return { name: 'Hover Pod', era: 'Future', body, glow, glass: [canopy(0.76, 1.3, -0.2, 1.25)], wheels: [], pool: CYAN };
  },
  () => {
    const body = [
      profile([[-1.9, 0.8], [2.5, 0.72], [2.3, 0.98], [0.9, 1.22], [-1.0, 1.28], [-1.9, 1.55]], 1.5, 0x3a3357),
      ...[1, -1].flatMap((s) => [
        profile([[-2.0, 0.62], [1.5, 0.62], [0.8, 0.95], [-1.9, 1.15]], 0.5, 0x6a55a8, s * 1.1),
        limb([s * 1.4, 0.82, 1.1], [s * 1.4, 0.95, -1.7], 0.05, PINK),
        profile([[-2.2, 1.2], [-1.35, 1.2], [-2.05, 2.0], [-2.4, 2.0]], 0.12, PINK, s * 0.75),
      ]),
      limb([0, 1.18, 1.6], [0, 0.95, 2.45], 0.05, PINK),
      rim(0.66, 1.32, -0.3, 1.3, PINK),
      ...driver('astro', BLACK, PINK, 0.82, -0.4, 0.62),
    ];
    const glow = [1, -1].flatMap((s) => [box(0.12, 0.08, 3.2, s * 1.1, 0.5, -0.2, PINK), ball(0.22, s * 0.5, 1.05, -2.05, PINK, 1, 0.7, 1.6), box(0.34, 0.08, 0.1, s * 0.45, 0.9, 2.5, CYAN)]);
    return { name: 'Neon Dart', era: 'Future', body, glow, glass: [canopy(0.7, 1.34, -0.3, 1.35)], wheels: [], pool: PINK };
  },
  () => {
    const body = [
      ball(0.95, 0, 1.05, 0, WHITE, 1, 0.62, 1.15), ball(0.9, 0, 0.82, 0, ORANGE, 1.08, 0.3, 1.22),
      ring(1.5, 0.17, 0, 0.9, 0, ORANGE),
      ...[0, 1, 2, 3].map((i) => { const a = Math.PI / 4 + (i * Math.PI) / 2; return limb([Math.sin(a) * 0.8, 0.88, Math.cos(a) * 0.8], [Math.sin(a) * 1.45, 0.9, Math.cos(a) * 1.45], 0.11, STEEL); }),
      rim(0.66, 1.45, 0, 1, STEEL),
      ball(0.25, 0, 0.9, 1.7, SUN), tube(0.2, 0.3, 0.5, 0, 0.92, -1.72, STEEL),
      ...driver('astro', ORANGE, WHITE, 0.95, -0.05, 0.55),
    ];
    const glow = [ring(1.5, 0.07, 0, 0.66, 0, SUN), ring(0.7, 0.1, 0, 0.45, 0, SUN), ball(0.2, 0, 0.92, -2.0, SUN, 1, 1, 1.5)];
    return { name: 'Orbit Saucer', era: 'Future', body, glow, glass: [canopy(0.7, 1.47, 0, 1)], wheels: [], pool: SUN };
  },
  () => {
    const body = [
      ball(1, 0, 1.02, -0.25, WHITE, 0.68, 0.42, 1.35), box(2.1, 0.12, 0.45, 0, 1.0, -1.65, TEAL), rim(0.58, 1.35, -0.3, 1.25, TEAL),
      ...[1, -1].flatMap((s) => [
        limb([s * 1.15, 0.75, -1.5], [s * 1.15, 0.75, 1.6], 0.36, TEAL), horn([s * 1.15, 0.75, 1.85], [s * 1.15, 0.75, 2.8], 0.35, WHITE),
        paint(torusG(0.38, 0.07, 6, 14).translate(s * 1.15, 0.75, 0.8), WHITE),
        tube(0.24, 0.34, 0.6, s * 1.15, 0.75, -2.1, STEEL),
        profile([[-1.6, 1.0], [-0.9, 1.0], [-1.5, 1.75], [-1.85, 1.75]], 0.12, WHITE, s * 1.15),
        limb([s * 0.5, 0.95, 0.3], [s * 0.95, 0.8, 0.3], 0.13, STEEL), limb([s * 0.5, 0.95, -0.9], [s * 0.95, 0.8, -0.9], 0.13, STEEL),
      ]),
      ...driver('astro', TEAL, WHITE, 0.85, -0.4, 0.6),
    ];
    const glow = [1, -1].flatMap((s) => [limb([s * 1.15, 0.37, -1.3], [s * 1.15, 0.37, 1.4], 0.07, GREEN), ball(0.2, s * 1.15, 0.75, -2.45, GREEN, 1, 1, 1.7)]);
    return { name: 'Twin Jet Sled', era: 'Future', body, glow, glass: [canopy(0.62, 1.37, -0.3, 1.3)], wheels: [], pool: GREEN };
  },
];

// ───────────────────────── materials, assembly and showroom ─────────────────────────

const clock = { value: 0 };
const OUTLINE = 0.035;
/** Adds leg swinging (and, for the outline, a push along the normal) to a stock material. */
function animated<T extends Material>(m: T, outline: boolean): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = clock;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 swing;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${outline ? `transformed += normalize(normal) * ${OUTLINE};` : ''}
        if (swing.x > 0.0) {
          float a = swing.x * sin(uTime * 9.0 + swing.y);
          vec2 d = transformed.yz - swing.zw;
          transformed.yz = swing.zw + vec2(cos(a) * d.x - sin(a) * d.y, sin(a) * d.x + cos(a) * d.y);
        }`);
  };
  m.customProgramCacheKey = () => `kart-${outline}`;
  return m;
}
const solid = animated(new MeshLambertMaterial({ vertexColors: true }), false);
const edge = animated(new MeshBasicMaterial({ color: INK, side: BackSide }), true);
const glowing = new MeshBasicMaterial({ vertexColors: true });
const glass = new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, emissive: 0x335566 });
const light = new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false });

type Parts = { body: G; glow?: G; glass?: G; wheels: Wheel[]; design: Design; triangles: number };
const cache = new Map<string, Parts>();
function partsFor(index: number, make: () => Design, distant: boolean): Parts {
  const key = `${index}-${distant}`;
  let p = cache.get(key);
  if (!p) {
    low = distant;
    const design = make();
    const wheels = design.wheels;
    p = {
      design, wheels, body: mergeGeometries(design.body)!,
      glow: design.glow.length ? mergeGeometries(design.glow)! : undefined,
      glass: design.glass.length ? mergeGeometries(design.glass)! : undefined,
      triangles: 0,
    };
    low = false;
    const count = (g?: G) => (g ? g.getAttribute('position').count / 3 : 0);
    p.triangles = Math.round(count(p.body) + count(p.glow) + count(p.glass) + wheels.reduce((n, w) => n + count(w.geo), 0));
    cache.set(key, p);
  }
  return p;
}

/** Soft dark patch under a kart: stands in for a real shadow at almost no cost. */
const blobGeo = new CircleGeometry(1, 16).rotateX(-Math.PI / 2);
const blobMat = new MeshBasicMaterial({ color: 0x101830, transparent: true, opacity: 0.28, depthWrite: false });

type Kart = {
  group: Group; lift: Group; blob: Mesh; wheels: { mesh: Mesh; edge: Mesh; front: boolean }[];
  solids: Mesh[]; edges: Mesh[]; full: Parts; far: Parts; design: Design; near: boolean | null;
  body: Mesh; bodyEdge: Mesh; glow?: Mesh; glass?: Mesh;
};

function build(index: number, make: () => Design): Kart {
  const full = partsFor(index, make, false), far = partsFor(index, make, true), design = full.design;
  const group = new Group(), lift = new Group();
  group.add(lift);
  const solids: Mesh[] = [], edges: Mesh[] = [];
  const outlined = (parent: Group, geo: G) => {
    const mesh = new Mesh(geo, solid), o = new Mesh(geo, edge);
    mesh.receiveShadow = true; mesh.add(o); parent.add(mesh); solids.push(mesh); edges.push(o);
    return [mesh, o] as const;
  };
  const plain = (geo: G, material: Material) => { const m = new Mesh(geo, material); lift.add(m); return m; };
  const [body, bodyEdge] = outlined(lift, full.body);
  const glow = full.glow ? plain(full.glow, glowing) : undefined;
  const glassMesh = full.glass ? plain(full.glass, glass) : undefined;
  // soft light patch on the road under a hovering craft
  if (design.pool !== undefined) group.add(new Mesh(paint(new CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(1.9, 1, 2.7).translate(0, 0.08, 0), design.pool), light));
  const blob = new Mesh(blobGeo, blobMat);
  blob.scale.set(1.5, 1, design.long ? 3.6 : 2.2); blob.position.set(0, 0.05, design.long ? 1.8 : 0);
  group.add(blob);
  const wheels = full.wheels.map((w) => {
    const [mesh, o] = outlined(group, w.geo);
    mesh.position.set(w.x, w.y, w.z); mesh.rotation.order = 'YXZ';
    return { mesh, edge: o, front: w.front };
  });
  return { group, lift, blob, wheels, solids, edges, full, far, design, near: null, body, bodyEdge, glow, glass: glassMesh };
}

/** Swaps a kart between its close-up and distant geometry. */
function setDetail(k: Kart, near: boolean) {
  if (k.near === near) return;
  k.near = near;
  const p = near ? k.full : k.far;
  k.body.geometry = k.bodyEdge.geometry = p.body;
  if (k.glow && p.glow) k.glow.geometry = p.glow;
  if (k.glass && p.glass) k.glass.geometry = p.glass;
  k.wheels.forEach((w, i) => { w.mesh.geometry = w.edge.geometry = p.wheels[i].geo; });
}

export type KartPreview = { tick(dt: number): void; key(code: string): void };

export function setupKarts(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, world: World): KartPreview {
  const root = new Group(); root.name = 'spike-karts';
  world.tiles.group.parent!.add(root);
  const eras = [greek, toy, future], all = eras.flat();
  const road = (dist: number, lateral: number) => {
    const p = world.track.pointAt(dist), t = world.track.tangentAt(dist).setY(0).normalize();
    return { p: p.add(new Vector3(t.z, 0, -t.x).multiplyScalar(lateral)), t };
  };
  const place = (k: Kart, dist: number, lateral: number, turn: number) => {
    const { p, t } = road(dist, lateral);
    k.group.position.set(p.x, p.y + 0.03, p.z);
    k.group.rotation.set(0, Math.atan2(t.x, t.z) + turn, 0);
    root.add(k.group);
  };

  let view: 'era' | 'one' | 'grid' | 'all' | 'off' = 'era';
  let era = 0, focus = -1, angle = 0.45, paused = false, outline = true, time = 0, heading = 0;
  let karts: Kart[] = [];
  /** `fast` is what a race would use; off shows every kart full detail with outlines and real shadows. */
  let fast = true, results = '', testing = false;

  const applyDetail = () => {
    const showroom = view === 'one' || view === 'era';
    const byDistance = karts.map((k) => ({ k, d: k.group.position.distanceTo(camera.position) })).sort((a, b) => a.d - b.d);
    byDistance.forEach(({ k, d }, rank) => {
      const near = !fast || showroom || (rank < 2 && d < 24);
      setDetail(k, near);
      for (const e of k.edges) e.visible = outline && near;
      for (const m of k.solids) m.castShadow = !fast;
      k.blob.visible = fast;
    });
  };

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);width:max-content;max-width:92vw;padding:10px 18px;background:rgba(255,255,255,.93);color:#1d2b53;border-radius:14px;font:600 14px/1.5 Fredoka,system-ui,sans-serif;box-shadow:0 3px 0 #1d2b53;text-align:center;white-space:pre-line';
  document.body.appendChild(panel);

  const layout = () => {
    root.clear();
    const t = world.track.tangentAt(32);
    heading = Math.atan2(t.x, t.z);
    let label = 'Karts hidden';
    if (view === 'era') {
      karts = eras[era].map((m) => build(all.indexOf(m), m));
      karts.forEach((k, i) => place(k, 30, (1.5 - i) * 4.5, -0.3));
      label = `${karts[0].design.era}  (${era + 1}/3)\n${karts.map((k) => k.design.name).reverse().join('  ·  ')}`;
    } else if (view === 'one') {
      karts = [build(focus, all[focus])];
      place(karts[0], 32, 0, 0);
      label = `${focus + 1}/12  ${karts[0].design.name} · ${karts[0].design.era}\n${karts[0].full.triangles.toLocaleString()} triangles close up · ${karts[0].far.triangles.toLocaleString()} far away`;
    } else if (view === 'grid') {
      karts = [0, 4, 8, 1, 5, 9, 2, 6].map((i) => build(i, all[i]));
      karts.forEach((k, i) => place(k, 18 + Math.floor(i / 2) * 9 + (i % 2) * 2, i % 2 ? -3 : 3, 0));
      label = '8 karts on the road (watch FPS and draw calls)';
    } else if (view === 'all') {
      karts = all.map((m, i) => build(i, m));
      karts.forEach((k, i) => place(k, 18 + Math.floor(i / 4) * 13, (1.5 - (i % 4)) * 4.5, 0));
      label = 'All twelve: one era per row';
    } else karts = [];
    applyDetail();
    panel.textContent = `${label}\nK next era   N next kart   L all twelve   G eight\nO outline ${outline ? 'on' : 'off'}   F fast karts ${fast ? 'ON' : 'OFF'}   M speed test   P stop turning   H hide${results}`;
  };

  /** Time to draw one frame, free of the screen's 60/30 FPS steps. */
  const frameCost = (frames: number) => {
    const gl = r.getContext(), px = new Uint8Array(4);
    const draw = () => { r.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    draw(); draw();
    const start = performance.now();
    for (let i = 0; i < frames; i++) draw();
    return { ms: (performance.now() - start) / frames, tris: Math.round(r.info.render.triangles / 1000) };
  };
  const speedTest = () => {
    testing = true;
    const before = { view, fast, outline };
    const rows: string[] = [];
    for (const [name, v, f] of [['No karts', 'off', true], ['8 karts, fast', 'grid', true], ['8 karts, full detail', 'grid', false]] as const) {
      view = v; fast = f; outline = true; layout();
      // a driver's view: behind the pack, about as far back as the race camera
      const eye = road(9, 0).p, ahead = road(36, 0).p;
      camera.position.set(eye.x, eye.y + 5.5, eye.z); camera.lookAt(ahead.x, ahead.y + 1, ahead.z);
      world.tiles.update(camera.position); world.followSun(ahead); applyDetail();
      const c = frameCost(40);
      rows.push(`${name}: ${c.ms.toFixed(1)} ms per frame · ${c.tris}k triangles`);
      console.info(`[karts] ${rows[rows.length - 1]}`);
    }
    ({ view, fast, outline } = before);
    results = `\n\n${rows.join('\n')}\n33 ms = 30 FPS`;
    testing = false; layout();
  };

  layout();
  return {
    tick(dt) {
      time += dt; clock.value = time;
      karts.forEach((k, i) => {
        if (k.design.pool !== undefined) k.lift.position.y = Math.sin(time * 2.4 + i) * 0.07 + 0.05;
        for (const w of k.wheels) { w.mesh.rotation.x = time * 2.5; w.mesh.rotation.y = w.front ? Math.sin(time * 0.8) * 0.25 : 0; }
      });
      if (testing || view === 'off' || !karts.length) return;
      if (!paused) angle += dt * 0.3;
      let centre: Vector3, radius: number, rise: number;
      if (view === 'one') {
        const long = karts[0].design.long;
        centre = road(32 + (long ? 1.8 : 0), 0).p; radius = long ? 10.5 : 8; rise = long ? 3.2 : 2.6;
      } else if (view === 'era') { centre = road(31 + (era === 0 ? 1.8 : 0), 0).p; radius = era === 0 ? 17 : 15; rise = 5; }
      else { centre = road(view === 'grid' ? 33 : 32, 0).p; radius = view === 'grid' ? 25 : 28; rise = view === 'grid' ? 9 : 13; }
      centre.y += 1.1;
      // back off in a narrow window so a whole line-up still fits
      const fit = Math.max(1, (view === 'one' ? 1 : 1.35) / camera.aspect);
      radius *= fit; rise *= fit;
      camera.position.set(centre.x + Math.sin(heading + angle) * radius, centre.y + rise, centre.z + Math.cos(heading + angle) * radius);
      camera.lookAt(centre);
      applyDetail();
      world.tiles.update(camera.position);
      world.followSun(centre);
    },
    key(code) {
      if (code === 'KeyK') { if (view === 'era') era = (era + 1) % 3; view = 'era'; angle = 0.45; }
      else if (code === 'KeyN') { focus = (focus + 1) % all.length; view = 'one'; angle = 0.75; }
      else if (code === 'KeyG') view = 'grid';
      else if (code === 'KeyL') view = 'all';
      else if (code === 'KeyO') outline = !outline;
      else if (code === 'KeyF') fast = !fast;
      else if (code === 'KeyM') { panel.textContent = 'Measuring, give it a few seconds…'; setTimeout(speedTest, 50); return; }
      else if (code === 'KeyH' || code === 'Digit1' || code === 'Digit2' || code === 'Digit6') view = 'off';
      else if (code === 'KeyP') { paused = !paused; return; }
      else return;
      layout();
    },
  };
}
