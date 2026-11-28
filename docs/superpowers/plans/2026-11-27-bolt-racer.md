# Bolt Racer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Bolt Racer and its driver stand on the Olympus track with turning wheels, a key shows eight of them, and eight cost at most 3 ms per frame.

**Architecture:** Pure builder functions in `src/karts/` make coloured geometry for each slot at two detail levels, with no WebGL, so they are tested in Node. A thin kart object turns a builder into meshes (outline, wheels, patch shadow, detail swap), and a showcase puts karts on the track.

**Tech Stack:** TypeScript 5 strict, three.js 0.170.0, Vite 6, Vitest 2 (Node 22).

**Spec:** `docs/superpowers/specs/2026-11-27-kart-look-design.md` (approved). Issues #1 and #2. Shape reference (copy shapes, sizes, colours; not structure): `git show spike/kart-look:src/spike/karts.ts`.

**Branch:** `issue-2-bolt-racer`, created from `issue-1-kart-look`.

## Global Constraints

- +Z forward, +Y up, +X left of travel, metres. Kart origin on the road under its centre.
- Slots: body, wheels, engine, flair, driver. Engine, flair and driver geometry is authored around its own anchor; body around the kart origin.
- Triangles per kart without outline: close ≤ 7,000, far ≤ 1,600.
- Close detail and outline: the player's kart and at most the 2 nearest others within 24 m of the camera. Everything else far.
- A soft dark patch replaces real kart shadows (`castShadow` false on every kart mesh).
- Matching karts share geometry.
- Eight karts cost at most 3 ms per frame more than none on the test machine (Intel UHD 617); 30 FPS or better.
- Colours: `PALETTE.orange`, `PALETTE.sun`, `PALETTE.ink`; flat colours, no image textures.
- Load stays about 10 s or less; no new dependencies.

## Review

- Code review is always done with the `/code-review` skill. This replaces any other code reviewer, including reviewer subagents.
- The owner reviews the UI: how it looks and plays.

## Review Focus

1. **Many karts close together:** no more than the player plus two may be full detail → `closeKarts` test (Task 4).
2. **A long or reversing frame** (tab switch, backing up): wheel angles stay finite and roll backwards when reversing → `update` test (Task 3).
3. **Steering input outside −1..1:** front wheels never turn further than the limit → clamp test (Task 3).
4. **Kart on the steepest climb:** it tilts with the road and neither floats nor sinks → `placeOnTrack` test (Task 4).
5. **Showing and hiding karts repeatedly:** geometry is reused, not rebuilt → sharing test (Task 3).

---

## File Structure

```
src/karts/types.ts        slot, wheel and model types
src/karts/shapes.ts       coloured primitive shapes at a detail level
src/karts/driver.ts       racing driver
src/karts/boltRacer.ts    Bolt Racer slots, wheels, anchors
src/karts/kart.ts         meshes: outline, wheels, patch shadow, detail swap, geometry cache
src/karts/placement.ts    close-detail rule and placing a kart on the track
src/karts/showcase.ts     one or eight karts on the track with a camera pose
src/viewer/frameCost.ts   time to draw a frame
Modify: src/config.ts, src/main.ts, src/viewer/hud.ts, index.html
Tests: tests/kartShapes.test.ts, boltRacer.test.ts, kart.test.ts, placement.test.ts, showcase.test.ts
```

---

### Task 1: Types and shapes

**Files:** Create `src/karts/types.ts`, `src/karts/shapes.ts`; Test `tests/kartShapes.test.ts`.

**Interfaces (Produces):**

```ts
export type Detail = 'close' | 'far';
export type Vec3 = [number, number, number];
export type AnchorName = 'engine' | 'flair' | 'driver';
export type SlotName = 'body' | AnchorName;
export type WheelSpec = { position: Vec3; radius: number; front: boolean; geometry: BufferGeometry };
export type KartModel = { slots: Record<SlotName, BufferGeometry>; anchors: Record<AnchorName, Vec3>; wheels: WheelSpec[] };
export type KartBuilder = (detail: Detail) => KartModel;

export function shapes(detail: Detail): {
  box(size: Vec3, at: Vec3, color: number, rotation?: Vec3): BufferGeometry;
  ball(radius: number, at: Vec3, color: number, scale?: Vec3): BufferGeometry;
  /** Cylinder along Z; r0 at the +Z end. */
  tube(r0: number, r1: number, length: number, at: Vec3, color: number): BufferGeometry;
  limb(from: Vec3, to: Vec3, radius: number, color: number): BufferGeometry;
  ring(radius: number, thickness: number, at: Vec3, color: number, rotation?: Vec3): BufferGeometry;
  cap(radius: number, sweep: number, at: Vec3, color: number, tiltX?: number): BufferGeometry;
  /** Side outline of [z, y] points pushed out to `width`, centred at x. */
  profile(points: [number, number][], width: number, color: number, x?: number): BufferGeometry;
  /** Merges parts into one geometry. */
  merge(parts: BufferGeometry[]): BufferGeometry;
};
export function triangleCount(g: BufferGeometry): number;
```

Every shape is non-indexed with exactly `position`, `normal` and `color` attributes. `far` uses plain boxes, no bevels and about 40 % of the segments.

- [ ] **Step 1: Write the failing tests**

```ts
const all = (d: Detail) => { const s = shapes(d); return [
  s.box([1, 1, 1], [0, 0, 0], 0xff0000), s.ball(0.5, [0, 0, 0], 0xff0000), s.tube(0.2, 0.3, 1, [0, 0, 0], 0xff0000),
  s.limb([0, 0, 0], [0, 1, 0], 0.2, 0xff0000), s.ring(0.4, 0.1, [0, 0, 0], 0xff0000), s.cap(0.4, 0.5, [0, 0, 0], 0xff0000),
  s.profile([[0, 0], [1, 0], [1, 1]], 1, 0xff0000)]; };
test('every shape carries position, normal and colour only, so parts can merge', () => {
  for (const d of ['close', 'far'] as const) {
    for (const g of all(d)) { expect(g.index).toBeNull(); expect(Object.keys(g.attributes).sort()).toEqual(['color', 'normal', 'position']); }
    expect(shapes(d).merge(all(d)).getAttribute('position').count).toBeGreaterThan(0);
  }
});
test('far shapes use fewer triangles', () => all('far').forEach((g, i) => expect(triangleCount(g)).toBeLessThan(triangleCount(all('close')[i]))));
test('limb spans its two points', () => {
  const g = shapes('close').limb([0, 0, 0], [0, 2, 0], 0.2, 0); g.computeBoundingBox();
  expect(g.boundingBox!.min.y).toBeCloseTo(-0.2, 1); expect(g.boundingBox!.max.y).toBeCloseTo(2.2, 1);
});
test('profile is as wide as asked at both detail levels', () => {
  for (const d of ['close', 'far'] as const) { const g = shapes(d).profile([[0, 0], [1, 0], [1, 1]], 1.2, 0); g.computeBoundingBox();
    expect(g.boundingBox!.max.x - g.boundingBox!.min.x).toBeCloseTo(1.2, 2); }
});
```

- [ ] **Step 2:** `npx vitest run tests/kartShapes.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `types.ts` and `shapes.ts` (spike functions `paint`, `box`, `ball`, `tube`, `limb`, `profile`; detail comes from the argument, not a module variable).
- [ ] **Step 4:** Run the test — Expected: PASS.
- [ ] **Step 5:** Commit `feat: kart shapes at two detail levels`.

### Task 2: Bolt Racer and driver

**Files:** Create `src/karts/driver.ts`, `src/karts/boltRacer.ts`; Test `tests/boltRacer.test.ts`.

**Interfaces:**
- Consumes: `shapes`, `triangleCount`, `KartModel`.
- Produces: `racingDriver(detail: Detail, suit: number, helmet: number): BufferGeometry` (origin at the seat) and `export const boltRacer: KartBuilder`.

Values: anchors engine `[0, 0.95, -1.1]`, flair `[0, 1.0, -1.45]`, driver `[0, 0.6, -0.35]`. Wheels: front radius 0.45, width 0.48, at `(±1.2, 0.45, 1.2)`; rear radius 0.68, width 0.76, at `(±1.34, 0.68, -0.95)`; wheel geometry centred on its own axle. Body includes nose, side pods, lightning bolts, bumper, floor, lamps and steering wheel; engine the block and twin exhausts; flair the rear wing and struts. Driver: face (eyes, nose, mouth), helmet with goggles, arms and hands reaching the wheel.

- [ ] **Step 1: Write the failing tests**

```ts
const placed = (m: KartModel) => [
  m.slots.body, ...(['engine', 'flair', 'driver'] as const).map((n) => m.slots[n].clone().translate(...m.anchors[n])),
  ...m.wheels.map((w) => w.geometry.clone().translate(...w.position))];
const total = (m: KartModel) => Object.values(m.slots).reduce((n, g) => n + triangleCount(g), 0) + m.wheels.reduce((n, w) => n + triangleCount(w.geometry), 0);
test('triangle limits', () => { expect(total(boltRacer('close'))).toBeLessThanOrEqual(7000); expect(total(boltRacer('far'))).toBeLessThanOrEqual(1600); });
test('every slot has geometry', () => { for (const d of ['close', 'far'] as const) for (const g of Object.values(boltRacer(d).slots)) expect(triangleCount(g)).toBeGreaterThan(0); });
test('nothing is below the road and the kart is kart sized', () => {
  for (const d of ['close', 'far'] as const) {
    const box = new Box3(); for (const g of placed(boltRacer(d))) { g.computeBoundingBox(); box.union(g.boundingBox!); }
    expect(box.min.y).toBeGreaterThanOrEqual(-0.001);
    expect(box.max.z - box.min.z).toBeGreaterThan(3.5); expect(box.max.z - box.min.z).toBeLessThan(4.8);
    expect(box.max.x - box.min.x).toBeLessThan(3.6);
  }
});
test('two front and two rear wheels touch the road', () => {
  const w = boltRacer('close').wheels;
  expect(w.filter((x) => x.front).length).toBe(2); expect(w.length).toBe(4);
  for (const x of w) expect(x.position[1]).toBeCloseTo(x.radius, 5);
});
test('parts sit around their own anchor so they can move to another kart', () => {
  const g = boltRacer('close').slots.engine; g.computeBoundingBox();
  expect(g.boundingBox!.getCenter(new Vector3()).length()).toBeLessThan(1);
});
```

- [ ] **Step 2:** `npx vitest run tests/boltRacer.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3:** Implement both files.
- [ ] **Step 4:** Run the test — Expected: PASS.
- [ ] **Step 5:** Commit `feat: Bolt Racer model and driver`.

### Task 3: Kart object

**Files:** Create `src/karts/kart.ts`; Test `tests/kart.test.ts`.

**Interfaces:**
- Consumes: `KartBuilder`, `PALETTE.ink`.
- Produces:

```ts
export const MAX_STEER = 0.35, OUTLINE_WIDTH = 0.035;
export type Kart = {
  /** Contains meshes named 'body', 'wheel' (x4), 'outline' (child of each of those) and 'shadow'. */
  group: Group;
  setDetail(close: boolean): void;
  /** speed in m/s (negative = reversing); steer −1..1, positive = left. */
  update(dt: number, speed: number, steer: number): void;
};
export function createKart(build: KartBuilder): Kart;
```

New karts start far. The three non-wheel slots are moved to their anchors and merged with the body. Geometry is cached per builder and detail (`WeakMap`). Outline: back-side `MeshBasicMaterial` in ink, vertices pushed `OUTLINE_WIDTH` along the normal with `onBeforeCompile`; visible only when close. Wheel meshes use rotation order `YXZ`; roll `+= speed * dt / radius`, wrapped to 2π.

- [ ] **Step 1: Write the failing tests**

```ts
const meshes = (k: Kart, name: string) => { const out: Mesh[] = []; k.group.traverse((o) => { if (o.name === name) out.push(o as Mesh); }); return out; };
test('one body, four wheels, a patch shadow and no real shadows', () => {
  const k = createKart(boltRacer);
  expect(meshes(k, 'body').length).toBe(1); expect(meshes(k, 'wheel').length).toBe(4); expect(meshes(k, 'shadow').length).toBe(1);
  k.group.traverse((o) => expect(o.castShadow).toBe(false));
});
test('far karts have no outline and fewer triangles', () => {
  const k = createKart(boltRacer), body = meshes(k, 'body')[0], far = triangleCount(body.geometry);
  expect(meshes(k, 'outline').every((o) => !o.visible)).toBe(true);
  k.setDetail(true);
  expect(triangleCount(body.geometry)).toBeGreaterThan(far); expect(meshes(k, 'outline').every((o) => o.visible)).toBe(true);
  expect((meshes(k, 'outline')[0].geometry)).toBe((meshes(k, 'outline')[0].parent as Mesh).geometry);
});
test('matching karts share geometry', () => {
  const a = createKart(boltRacer), b = createKart(boltRacer);
  expect(meshes(a, 'body')[0].geometry).toBe(meshes(b, 'body')[0].geometry);
});
test('wheels roll forwards and backwards and survive a long frame', () => {
  const k = createKart(boltRacer), w = meshes(k, 'wheel')[0];
  k.update(0.01, 10, 0); const forward = w.rotation.x; expect(forward).toBeGreaterThan(0);
  k.update(0.02, -10, 0); expect(w.rotation.x).toBeLessThan(forward);
  k.update(60, 45, 0); expect(Number.isFinite(w.rotation.x)).toBe(true); expect(Math.abs(w.rotation.x)).toBeLessThanOrEqual(Math.PI * 2);
});
test('only the front wheels steer, never past the limit', () => {
  const k = createKart(boltRacer); k.update(0.016, 0, 7);
  const turned = meshes(k, 'wheel').map((w) => w.rotation.y);
  expect(turned.filter((y) => y === MAX_STEER).length).toBe(2); expect(turned.filter((y) => y === 0).length).toBe(2);
});
```

- [ ] **Step 2:** `npx vitest run tests/kart.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `kart.ts`.
- [ ] **Step 4:** Run the test — Expected: PASS.
- [ ] **Step 5:** Commit `feat: kart meshes with outline, wheels and two detail levels`.

### Task 4: Detail rule and placement

**Files:** Create `src/karts/placement.ts`; Modify `src/config.ts` (`CLOSE_KART_RANGE = 24`, `CLOSE_KART_OTHERS = 2`); Test `tests/placement.test.ts`.

**Interfaces:**
- Consumes: `Kart`, `TrackModel`.
- Produces: `closeKarts(distances: number[], player: number | null): boolean[]` and `placeOnTrack(group: Object3D, track: TrackModel, dist: number, lateral: number): void` (position on the road surface, `y = road + 0.02`; +Z along the 3D tangent).

- [ ] **Step 1: Write the failing tests**

```ts
test('player plus the two nearest others are close', () => expect(closeKarts([50, 3, 4, 5, 6], 0)).toEqual([true, true, true, false, false]));
test('others beyond 24 m stay far', () => expect(closeKarts([0, 23.9, 24.1], 0)).toEqual([true, true, false]));
test('without a player only two are close', () => expect(closeKarts([1, 2, 3], null)).toEqual([true, true, false]));
const track = buildTrack(OLYMPUS_POINTS);
test('a kart on the steepest climb tilts with the road and sits on it', () => {
  const s = track.samples.reduce((a, b) => (b.tangent.y > a.tangent.y ? b : a)), g = new Group();
  placeOnTrack(g, track, s.dist, 0);
  expect(g.position.y).toBeCloseTo(s.pos.y + 0.02, 1);
  const fwd = new Vector3(0, 0, 1).applyQuaternion(g.quaternion); expect(fwd.dot(s.tangent)).toBeGreaterThan(0.999);
});
test('positive lateral is left of travel', () => {
  const g = new Group(); placeOnTrack(g, track, 30, 3);
  expect(track.lateral(g.position.x, g.position.z, track.nearestIndex(g.position.x, g.position.z))).toBeCloseTo(3, 1);
});
```

- [ ] **Step 2:** `npx vitest run tests/placement.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `placement.ts` and the two constants.
- [ ] **Step 4:** Run the test — Expected: PASS.
- [ ] **Step 5:** Commit `feat: close-kart rule and kart placement on the track`.

### Task 5: Showcase, speed test and wiring

**Files:** Create `src/karts/showcase.ts`, `src/viewer/frameCost.ts`; Modify `src/main.ts`, `src/viewer/hud.ts`, `index.html`; Test `tests/showcase.test.ts`.

**Interfaces:**
- Consumes: `createKart`, `boltRacer`, `closeKarts`, `placeOnTrack`.
- Produces:

```ts
export type ShowcaseCount = 0 | 1 | 8;
export type Showcase = {
  group: Group; readonly count: ShowcaseCount;
  setCount(n: ShowcaseCount): void;
  /** Moves wheels, picks detail by distance and writes the camera pose; does nothing to the camera when count is 0. */
  tick(dt: number, camera: PerspectiveCamera): void;
};
export function createShowcase(track: TrackModel): Showcase;
export function frameCost(draw: () => void, frames: number, now?: () => number): number; // ms per frame, after 2 warm-up draws
```

Eight karts: pairs at lap distance `18 + row*9 (+2 for the second of a pair)`, lateral `±3`; camera behind at distance 9, 5.5 m up, looking at distance 36. One kart: at distance 32, camera orbiting 8 m out, 2.6 m up. Wheels shown at 6 m/s with gentle steering. Keys: **K** cycles 0 → 1 → 8 → 0; **1**/**2** leave the showcase; **M** measures with 0 and then 8 karts (40 frames each, render then `gl.readPixels` of one pixel) and writes `Karts: +X.X ms` to a new HUD row `data-hud="karts"`. HUD camera label `Karts (K)`; key help gains `K karts · M kart speed`.

- [ ] **Step 1: Write the failing tests**

```ts
test('frameCost averages the timed draws and ignores warm-up', () => {
  let t = 0, n = 0; const ms = frameCost(() => { n++; t += n <= 2 ? 100 : 5; }, 10, () => t);
  expect(ms).toBeCloseTo(5, 5); expect(n).toBe(12);
});
const track = buildTrack(OLYMPUS_POINTS);
test('shows the number asked and at most two close', () => {
  const s = createShowcase(track), camera = new PerspectiveCamera();
  for (const n of [1, 8, 0, 8] as const) { s.setCount(n); s.tick(0.016, camera); expect(s.group.children.length).toBe(n); }
  let outlines = 0; s.group.traverse((o) => { if (o.name === 'outline' && o.visible) outlines++; });
  expect(outlines).toBeLessThanOrEqual(2 * 5);
});
test('leaves the camera alone when hidden', () => {
  const s = createShowcase(track), camera = new PerspectiveCamera(); camera.position.set(1, 2, 3);
  s.tick(0.016, camera); expect(camera.position.toArray()).toEqual([1, 2, 3]);
});
```

- [ ] **Step 2:** `npx vitest run tests/showcase.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3:** Implement both files and the wiring.
- [ ] **Step 4:** `npm test` and `npm run build` — Expected: all pass; build succeeds.
- [ ] **Step 5:** In a browser, check K and M; record the `+ms` figure (limit 3.0).
- [ ] **Step 6:** Commit `feat: kart showcase on the track with speed test`.

## Finish

- [ ] Run `/code-review` on the branch and fix what matters.
- [ ] Owner checks the look (K) and speed (M) in Chrome.
- [ ] Ask the owner before the first push; then open the pull request for #1 and #2 and merge when approved.
