# Olympus Terrain and Track Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser scene of the first Myth Karts track: a closed 2.5–3 km Olympus road climbing from a valley to a summit temple through large, realistic-scale, Toybox-styled terrain, viewable with a race-speed "track tour" camera and a free-fly camera.

**Architecture:** Pure TypeScript modules build data (track spline → road distance grid → height field → tile geometry → scenery placements) with no WebGL dependency, so each is unit-tested in Node. A thin `world` layer turns that data into three.js meshes; a `viewer` layer adds cameras and a stats HUD. Driving, karts and bots come in the next plan; this plan ends with a scene the owner can fly through and time a lap on.

**Tech Stack:** TypeScript 5 (strict), Vite 6, three.js 0.170.0, Vitest 2 (+ jsdom for one DOM test), vite-plugin-singlefile for the shareable build.

**Spec:** Myth Karts Game Design Doc — https://claude.ai/artifact/BWRywT1uesB1d1P2E7aFD8 (sections "Tracks, eras and terrain", "Art, UI and sound", "Technical architecture"). Feel reference: driving test spike, `/home/claude/spike/src/main.js` (throwaway; copy values, not code structure). That path no longer exists; the copy lives in the MythKarts project at `claude/reference/driving-test-spike.js`.

## Global Constraints

- Units are metres; +Y is up. One seed for everything: `WORLD_SEED = 1337`.
- Lap length 2500–3000 m (spec: "around 2.5 to 3 km a lap").
- Lap time at the tuned average speed of 38 m/s must fall in 65–80 s (spec: "about 65 to 80 seconds").
- Road half-width `ROAD_HALF_WIDTH = 9`, curb width `CURB_WIDTH = 1.6` (driving test values).
- Maximum road grade 12 % anywhere on the loop.
- Toybox palette (spec): sky `#8FD3FF`, grass `#7BD35A`, darker grass `#6CC551`, track `#5E6382`, orange `#FF6B35`, sun yellow `#FFD23F`, navy ink `#1D2B53`. Added for terrain: rock `#B8B2A7`, snow `#FFFFFF`, dirt shoulder `#D9B77A`, fog `#BFE6FF`.
- Flat-shaded, low-poly look: `flatShading: true` on terrain and props.
- Load budget: first view in about 10 s on a work laptop; terrain + scenery build ≤ 1.5 s in the browser.
- Runtime budget: ≤ 150 draw calls, pixel ratio capped at 1.5, one shadow-casting light with a 2048 shadow map.
- No runtime network requests except Google Fonts (artifact page policy); everything else is bundled.
- No banked turns in this plan (spec mentions them; deferred to the driving plan because banking changes how the terrain is carved).

## Review

- Code review is always done with the `/code-review` skill. This replaces any other code reviewer, including reviewer subagents.
- The owner reviews the UI: how it looks and plays.

## Review Focus

1. **Laptop with built-in graphics or a 4K screen:** frame rate collapses if pixel ratio is uncapped → `pickPixelRatio` test in Task 1.
2. **Browser without WebGL** (locked-down work PCs): the page must show a plain message, not a blank screen → `mountOrExplain` test in Task 1.
3. **Free-fly camera pushed into a hillside:** the camera must stay above ground → `clampAboveGround` test in Task 9.
4. **Terrain poking through the road** at crests and switchbacks → road-flatness test in Task 5 and road-above-terrain test in Task 7.
5. **Window resized or a phone held in portrait:** the view must keep its aspect ratio → `resizeViewport` test in Task 9.

---

## File Structure

```
myth-karts/
  index.html                     page shell, HUD markup, fonts
  package.json / tsconfig.json / vite.config.ts / vitest.config.ts
  src/
    config.ts                    every constant in Global Constraints
    core/random.ts               seeded RNG (mulberry32)
    core/noise.ts                2D value noise + fBm
    platform/display.ts          pickPixelRatio, mountOrExplain (WebGL check)
    track/olympus.ts             the Olympus control points
    track/trackModel.ts          spline sampling, nearest sample, lateral offset
    terrain/roadField.ts         grid of distance-to-road and road height
    terrain/heightField.ts       terrain height + slope from noise, mountains and road carve
    terrain/tileGeometry.ts      one tile's BufferGeometry with colours and skirts
    terrain/terrainTiles.ts      tile grid + LOD choice per frame
    track/roadMesh.ts            road and curb ribbons
    scenery/scatter.ts           deterministic tree/rock positions
    scenery/props.ts             instanced trees and rocks, summit temple, start arch, billboards
    world/world.ts               assembles scene, lights, fog
    viewer/cameras.ts            tour camera, fly camera, clamp, resize
    viewer/hud.ts                load time, FPS, draw calls, lap timer
    main.ts                      entry: build world, start loop
  tests/                         one *.test.ts per module above
```

---

### Task 1: Project scaffold and display safety

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/config.ts`, `src/platform/display.ts`, `src/main.ts` (placeholder that calls `mountOrExplain`)
- Test: `tests/display.test.ts`

**Interfaces:**
- Produces: `src/config.ts` exports `WORLD_SEED`, `ROAD_HALF_WIDTH`, `CURB_WIDTH`, `MAX_GRADE = 0.12`, `TOUR_SPEED = 38`, `PALETTE` (object keyed `sky, grass, grassDark, track, orange, sun, ink, rock, snow, dirt, fog`), `TERRAIN_SIZE = 2048`, `TILE_SIZE = 256`, `TERRAIN_CENTER = { x: 64, z: 320 }`.
- Produces: `pickPixelRatio(devicePixelRatio: number): number`; `mountOrExplain(container: HTMLElement, makeRenderer: () => unknown): boolean` — returns `false` and writes a message into `container` when `makeRenderer` throws.

- [ ] **Step 1:** `npm create vite@latest . -- --template vanilla-ts`, then `npm i three@0.170.0 && npm i -D @types/three@0.170.0 vitest@2 jsdom vite-plugin-singlefile`. Enable `"strict": true`. Add scripts `"test": "vitest run"`, `"build": "vite build"`.
- [ ] **Step 2: Write the failing tests**

```ts
// tests/display.test.ts  (// @vitest-environment jsdom)
test('caps pixel ratio at 1.5', () => {
  expect(pickPixelRatio(1)).toBe(1);
  expect(pickPixelRatio(2)).toBe(1.5);
  expect(pickPixelRatio(3)).toBe(1.5);
});
test('explains when WebGL is unavailable', () => {
  const el = document.createElement('div');
  const ok = mountOrExplain(el, () => { throw new Error('no webgl'); });
  expect(ok).toBe(false);
  expect(el.textContent).toContain('needs WebGL');
});
```

- [ ] **Step 3:** Run `npx vitest run tests/display.test.ts` — expect FAIL (module not found).
- [ ] **Step 4:** Implement `src/config.ts` and `src/platform/display.ts`. Message copy: "Myth Karts needs WebGL, which this browser has turned off. Try Chrome, Edge or Firefox, or ask IT to enable hardware acceleration."
- [ ] **Step 5:** Run `npx vitest run` — expect PASS. Run `npm run dev` — page loads with no console errors.
- [ ] **Step 6:** `git add -A && git commit -m "chore: scaffold Myth Karts with display safety checks"`

### Task 2: Seeded randomness and noise

**Files:**
- Create: `src/core/random.ts`, `src/core/noise.ts`
- Test: `tests/noise.test.ts`

**Interfaces:**
- Produces: `mulberry32(seed: number): () => number` (values in [0, 1)); `valueNoise2D(seed: number): (x: number, z: number) => number` (values in [-1, 1], smooth, lattice spacing 1); `fbm2D(noise: (x: number, z: number) => number, x: number, z: number, octaves: number, lacunarity = 2, gain = 0.5): number` (normalised to [-1, 1]).

- [ ] **Step 1: Write the failing tests**

```ts
test('mulberry32 is deterministic', () => {
  const a = mulberry32(1337), b = mulberry32(1337);
  expect([a(), a(), a()]).toEqual([b(), b(), b()]);
});
test('value noise stays in range and is continuous', () => {
  const n = valueNoise2D(1337);
  for (let i = 0; i < 1000; i++) {
    const x = i * 0.37, z = i * 0.11, v = n(x, z);
    expect(v).toBeGreaterThanOrEqual(-1); expect(v).toBeLessThanOrEqual(1);
    expect(Math.abs(n(x + 0.001, z) - v)).toBeLessThan(0.01);
  }
});
test('fbm is deterministic and in range', () => {
  const n = valueNoise2D(1337);
  expect(fbm2D(n, 12.5, -40.25, 5)).toBe(fbm2D(n, 12.5, -40.25, 5));
  expect(Math.abs(fbm2D(n, 3, 4, 5))).toBeLessThanOrEqual(1);
});
```

- [ ] **Step 2:** Run `npx vitest run tests/noise.test.ts` — expect FAIL.
- [ ] **Step 3:** Implement. Value noise: hash the four lattice corners from the seed (integer hash, no tables shared between seeds), interpolate with smootherstep `t*t*t*(t*(6t-15)+10)`.
- [ ] **Step 4:** Run tests — expect PASS.
- [ ] **Step 5:** `git commit -am "feat: seeded RNG and value-noise fBm"` (add new files first).

### Task 3: The Olympus track model

**Files:**
- Create: `src/track/olympus.ts`, `src/track/trackModel.ts`
- Test: `tests/trackModel.test.ts`

**Interfaces:**
- Produces: `OLYMPUS_POINTS: [x: number, y: number, z: number][]` — exactly these, valley start → summit (point 6) → back:

```ts
[[0,0,0],[296,4,-18],[518,18,92],[574,40,314],[444,62,500],[240,80,462],
 [130,98,610],[-111,90,666],[-351,66,555],[-462,40,314],[-370,18,111],[-203,6,55]]
```

- Produces: `type TrackSample = { pos: Vector3; tangent: Vector3; normal: Vector3 /* horizontal, unit, left of travel */; dist: number }`; `type TrackModel = { samples: TrackSample[]; length: number; nearestIndex(x: number, z: number, guess?: number): number; lateral(x: number, z: number, index: number): number; pointAt(dist: number): Vector3; tangentAt(dist: number): Vector3 }`; `buildTrack(points: [number, number, number][], spacing = 2): TrackModel` — closed centripetal `CatmullRomCurve3`, samples every `spacing` metres. `nearestIndex` searches ±40 samples around `guess` when given, else all samples.

- [ ] **Step 1: Write the failing tests**

```ts
const t = buildTrack(OLYMPUS_POINTS);
test('lap length is 2.5–3 km', () => { expect(t.length).toBeGreaterThanOrEqual(2500); expect(t.length).toBeLessThanOrEqual(3000); });
test('lap at tour speed takes 65–80 s', () => { const s = t.length / TOUR_SPEED; expect(s).toBeGreaterThanOrEqual(65); expect(s).toBeLessThanOrEqual(80); });
test('no grade steeper than 12%', () => {
  t.samples.forEach((s, i) => { const n = t.samples[(i + 1) % t.samples.length];
    const run = Math.hypot(n.pos.x - s.pos.x, n.pos.z - s.pos.z);
    expect(Math.abs(n.pos.y - s.pos.y) / run).toBeLessThanOrEqual(MAX_GRADE); });
});
test('road never overlaps itself', () => {
  const minGap = 2 * (ROAD_HALF_WIDTH + CURB_WIDTH) + 20; // room for a shoulder between passes
  for (let i = 0; i < t.samples.length; i += 4) for (let j = 0; j < t.samples.length; j += 4) {
    const along = Math.abs(t.samples[i].dist - t.samples[j].dist), loopGap = Math.min(along, t.length - along);
    if (loopGap > 150) expect(t.samples[i].pos.distanceTo(t.samples[j].pos)).toBeGreaterThan(minGap);
  }
});
test('summit is the highest point and the start is flat', () => {
  expect(Math.max(...t.samples.map(s => s.pos.y))).toBeCloseTo(98, -1);
  expect(Math.abs(t.samples[0].tangent.y)).toBeLessThan(0.05);
});
test('nearestIndex and lateral agree with geometry', () => {
  const s = t.samples[300], p = s.pos.clone().addScaledVector(s.normal, 5);
  const i = t.nearestIndex(p.x, p.z);
  expect(Math.abs(i - 300)).toBeLessThanOrEqual(2);
  expect(t.lateral(p.x, p.z, i)).toBeCloseTo(5, 0);
});
```

- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement. If the length or grade test fails on these points, adjust only the y values (grade) or apply one uniform x/z scale factor (length) in `olympus.ts`, and record the change in the commit message.
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5:** Commit `feat: Olympus track model (2.5–3 km closed loop)`.

### Task 4: Road distance field

**Files:**
- Create: `src/terrain/roadField.ts`
- Test: `tests/roadField.test.ts`

**Interfaces:**
- Consumes: `TrackModel` (Task 3).
- Produces: `type RoadField = { distance(x: number, z: number): number; roadHeight(x: number, z: number): number }`; `buildRoadField(track: TrackModel, opts = { cell: 4, radius: 60, center: TERRAIN_CENTER, size: TERRAIN_SIZE }): RoadField`. Grid of `size / cell` cells per side storing distance to the nearest track sample (horizontal) and that sample's `y`; cells farther than `radius` store `radius`. Queries bilinearly interpolate; outside the grid return `radius` and the nearest-edge height.

- [ ] **Step 1: Write the failing tests**

```ts
const track = buildTrack(OLYMPUS_POINTS), field = buildRoadField(track);
const rng = mulberry32(7);
test('distance matches brute force within 3 m near the road', () => {
  for (let k = 0; k < 300; k++) {
    const s = track.samples[Math.floor(rng() * track.samples.length)], off = (rng() - 0.5) * 80;
    const x = s.pos.x + s.normal.x * off, z = s.pos.z + s.normal.z * off;
    const brute = Math.min(...track.samples.map(q => Math.hypot(q.pos.x - x, q.pos.z - z)));
    expect(Math.abs(Math.min(field.distance(x, z), 60) - Math.min(brute, 60))).toBeLessThan(3);
  }
});
test('road height on the centreline matches the track', () => {
  const s = track.samples[500];
  expect(field.roadHeight(s.pos.x, s.pos.z)).toBeCloseTo(s.pos.y, 0);
});
test('builds in under 1 s', () => { const t0 = performance.now(); buildRoadField(track); expect(performance.now() - t0).toBeLessThan(1000); });
```

- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement by stamping: for each sample, visit cells within `radius` and keep the smaller distance (and its sample's y). Use `Float32Array`s.
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5:** Commit `feat: road distance field for terrain carving`.

### Task 5: Height field

**Files:**
- Create: `src/terrain/heightField.ts`
- Test: `tests/heightField.test.ts`

**Interfaces:**
- Consumes: `RoadField` (Task 4), `valueNoise2D`, `fbm2D` (Task 2).
- Produces: `type HeightField = { heightAt(x: number, z: number): number; slopeAt(x: number, z: number): number /* rise over run, central difference 1 m */ }`; `buildHeightField(road: RoadField, seed: number): HeightField`.

Height recipe (decided here; tune numbers only if a test fails):

```
base     = 18 * fbm2D(n, x/220, z/220, 5) + 6 * fbm2D(n, x/60, z/60, 3)
massif   = 120 * exp(-((x-130)^2 + (z-610)^2) / (2 * 380^2))        // Olympus rises around the summit
ring     = 260 * smoothstep(800, 1150, dist((x,z), TERRAIN_CENTER)) * (0.7 + 0.3 * fbm2D(n, x/300, z/300, 3))
natural  = base + massif + ring
w        = 1 - smoothstep(ROAD_HALF_WIDTH + CURB_WIDTH + 1, ROAD_HALF_WIDTH + 45, road.distance(x, z))
height   = lerp(natural, road.roadHeight(x, z) - 0.3, w)
```

- [ ] **Step 1: Write the failing tests**

```ts
const track = buildTrack(OLYMPUS_POINTS), road = buildRoadField(track), h = buildHeightField(road, WORLD_SEED);
test('terrain sits just under the road across its full width', () => {
  for (let i = 0; i < track.samples.length; i += 5) {
    const s = track.samples[i];
    for (const off of [-ROAD_HALF_WIDTH - CURB_WIDTH, 0, ROAD_HALF_WIDTH + CURB_WIDTH]) {
      const y = h.heightAt(s.pos.x + s.normal.x * off, s.pos.z + s.normal.z * off);
      expect(y).toBeLessThanOrEqual(s.pos.y - 0.1); expect(y).toBeGreaterThan(s.pos.y - 1.0);
    }
  }
});
test('mountains rise at the map edge', () => { expect(h.heightAt(TERRAIN_CENTER.x + 1000, TERRAIN_CENTER.z)).toBeGreaterThan(150); });
test('deterministic for a seed', () => { expect(buildHeightField(road, WORLD_SEED).heightAt(12, 34)).toBe(h.heightAt(12, 34)); });
test('shoulders are drivable, not cliffs', () => {
  const s = track.samples[800], p = (o: number) => [s.pos.x + s.normal.x * o, s.pos.z + s.normal.z * o] as const;
  expect(h.slopeAt(...p(ROAD_HALF_WIDTH + 6))).toBeLessThan(0.6);
});
```

- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement the recipe.
- [ ] **Step 4:** Run — expect PASS. If "under the road" fails at a few samples, widen the inner blend radius by up to 2 m; do not lower the road.
- [ ] **Step 5:** Commit `feat: terrain height field with Olympus massif and road carve`.

### Task 6: Terrain tiles and level of detail

**Files:**
- Create: `src/terrain/tileGeometry.ts`, `src/terrain/terrainTiles.ts`
- Test: `tests/terrainTiles.test.ts`

**Interfaces:**
- Consumes: `HeightField` (Task 5), `RoadField` (for the dirt shoulder colour).
- Produces: `buildTileGeometry(h: HeightField, road: RoadField, originX: number, originZ: number, size: number, segments: number): BufferGeometry` — `(segments+1)^2` grid vertices plus a 4 m skirt hanging below every edge vertex (hides cracks between LOD levels), non-indexed for flat shading, `color` attribute per vertex.
- Produces: `colourFor(height: number, slope: number, roadDist: number, noise: number): Color` — rules in order: `roadDist < ROAD_HALF_WIDTH + 6` → dirt; `height > 200` → snow; `slope > 0.7` → rock; `noise > 0.2` → grassDark; else grass.
- Produces: `pickSegments(distanceToCamera: number): 64 | 32 | 16` — `< 400 → 64`, `< 900 → 32`, else `16`.
- Produces: `class TerrainTiles { group: Group; constructor(h: HeightField, road: RoadField, material: Material); update(camera: Vector3): void }` — 8×8 tiles of `TILE_SIZE` over `TERRAIN_SIZE` centred on `TERRAIN_CENTER`; rebuilds a tile only when its segment count changes; caches built geometries per (tile, segments).

- [ ] **Step 1: Write the failing tests**

```ts
test('LOD thresholds', () => { expect(pickSegments(100)).toBe(64); expect(pickSegments(500)).toBe(32); expect(pickSegments(2000)).toBe(16); });
test('neighbouring tiles share edge heights', () => {
  const a = buildTileGeometry(h, road, 0, 0, 256, 32), b = buildTileGeometry(h, road, 256, 0, 256, 32);
  // sample the shared edge x = 256 at 5 z positions via h directly and via both geometries' edge vertices
  for (const z of [0, 64, 128, 192, 256]) expect(edgeHeight(a, 256, z)).toBeCloseTo(edgeHeight(b, 256, z), 5);
});
test('colour rules', () => {
  expect(colourFor(250, 0.1, 500, 0).getHexString()).toBe('ffffff');
  expect(colourFor(20, 0.9, 500, 0).getHexString()).toBe('b8b2a7');
  expect(colourFor(20, 0.1, 10, 0).getHexString()).toBe('d9b77a');
});
test('a 64-segment tile builds in under 60 ms', () => { const t0 = performance.now(); buildTileGeometry(h, road, 0, 0, 256, 64); expect(performance.now() - t0).toBeLessThan(60); });
```

(`edgeHeight` is a small test helper that finds the vertex at (x, z) in the position attribute.)

- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement. Colours: hex values from `PALETTE`, converted with `Color.setHex(...)` in sRGB and the material set to `vertexColors: true, flatShading: true`.
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5:** Commit `feat: tiled terrain with distance-based detail`.

### Task 7: Road and curb meshes

**Files:**
- Create: `src/track/roadMesh.ts`
- Test: `tests/roadMesh.test.ts`

**Interfaces:**
- Consumes: `TrackModel`, `HeightField`.
- Produces: `buildRoadGeometry(track: TrackModel, inner: number, outer: number, lift: number, vScale: number): BufferGeometry` — ribbon between lateral offsets `inner` and `outer`, each vertex at the sample's `y + lift`, `uv.v = dist / vScale`. `createRoadMeshes(track: TrackModel): Group` — road (`-9..9`, lift 0.02, vScale 12, asphalt canvas texture as in the spike with a centre dash) and two curbs (`±9..±10.6`, lift 0.05, vScale 4, red `#FF5A5F` / white stripes).

- [ ] **Step 1: Write the failing tests**

```ts
test('road surface is above the terrain everywhere', () => {
  const g = buildRoadGeometry(track, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.02, 12), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 7) expect(p.getY(i)).toBeGreaterThan(h.heightAt(p.getX(i), p.getZ(i)));
});
test('road closes the loop', () => {
  const g = buildRoadGeometry(track, -9, 9, 0.02, 12), p = g.getAttribute('position');
  expect(p.getX(0)).toBeCloseTo(p.getX(p.count - 2), 3); expect(p.getZ(0)).toBeCloseTo(p.getZ(p.count - 2), 3);
});
```

- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement (canvas textures created only when `document` exists, so tests run headless).
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5:** Commit `feat: road and curb ribbons following track elevation`.

### Task 8: Scenery placement and props

**Files:**
- Create: `src/scenery/scatter.ts`, `src/scenery/props.ts`
- Test: `tests/scatter.test.ts`

**Interfaces:**
- Consumes: `HeightField`, `RoadField`, `TrackModel`, `mulberry32`.
- Produces: `type Placement = { x: number; y: number; z: number; scale: number; rotY: number }`; `scatter(h: HeightField, road: RoadField, rng: () => number, count: number, rules: { minRoadDist: number; maxSlope: number; maxHeight: number }): Placement[]` — rejection sampling over the terrain square, gives up after `count * 20` tries.
- Produces: `createProps(track: TrackModel, h: HeightField, road: RoadField, seed: number): Group` containing: 1500 trees (one `InstancedMesh` for trunks, one for cone leaves; rules `{ minRoadDist: ROAD_HALF_WIDTH + 8, maxSlope: 0.5, maxHeight: 180 }`), 300 rocks (`IcosahedronGeometry` detail 0, rock colour, rules `{ minRoadDist: ROAD_HALF_WIDTH + 4, maxSlope: 2, maxHeight: 400 }`), the summit temple beside track point 6 (spike's temple, scaled 1.5×), the start arch at sample 0, and the four spike billboards (Hermes Express, Valhalla Energy, Olympus Pizza, Atlas Movers) at 6 %, 30 %, 55 %, 72 % of the lap, facing oncoming karts.

- [ ] **Step 1: Write the failing tests**

```ts
const trees = scatter(h, road, mulberry32(WORLD_SEED), 1500, { minRoadDist: ROAD_HALF_WIDTH + 8, maxSlope: 0.5, maxHeight: 180 });
test('places most of what was asked', () => { expect(trees.length).toBeGreaterThan(1200); });
test('never on or beside the road, never on cliffs or snow', () => {
  for (const t of trees) { expect(road.distance(t.x, t.z)).toBeGreaterThanOrEqual(ROAD_HALF_WIDTH + 8);
    expect(h.slopeAt(t.x, t.z)).toBeLessThanOrEqual(0.5); expect(t.y).toBeLessThanOrEqual(180); }
});
test('same seed, same forest', () => { expect(scatter(h, road, mulberry32(WORLD_SEED), 50, { minRoadDist: 17, maxSlope: 0.5, maxHeight: 180 }))
  .toEqual(scatter(h, road, mulberry32(WORLD_SEED), 50, { minRoadDist: 17, maxSlope: 0.5, maxHeight: 180 })); });
```

- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement. Props cast shadows; trees and rocks are 4 draw calls in total.
- [ ] **Step 4:** Run — expect PASS.
- [ ] **Step 5:** Commit `feat: scenery scatter, temple, start arch and billboards`.

### Task 9: World, cameras and HUD

**Files:**
- Create: `src/world/world.ts`, `src/viewer/cameras.ts`, `src/viewer/hud.ts`; replace `src/main.ts`; extend `index.html` with the HUD
- Test: `tests/cameras.test.ts`

**Interfaces:**
- Consumes: everything above.
- Produces: `buildWorld(scene: Scene): { track: TrackModel; heights: HeightField; tiles: TerrainTiles; buildMs: number }` — sky colour, `Fog(PALETTE.fog, 300, 1800)`, hemisphere light, one shadow-casting sun that follows the camera target.
- Produces: `tourPose(track: TrackModel, h: HeightField, elapsedSec: number): { position: Vector3; lookAt: Vector3 }` — travels `TOUR_SPEED` m/s along the track, camera 14 m behind (the owner's tuned camera distance) and 5 m above the road, looking 10 m ahead.
- Produces: `clampAboveGround(pos: Vector3, h: HeightField, minClearance = 2): Vector3`; `resizeViewport(camera: PerspectiveCamera, renderer: { setSize(w: number, h: number): void }, w: number, h: number): void`; `class FlyCamera` (WASD + drag to look, Shift to go fast, clamped every frame).
- Produces: HUD showing load time (ms), FPS, draw calls, triangles, current camera mode, and in tour mode the lap timer and lap count. Keys: `1` tour, `2` fly.

- [ ] **Step 1: Write the failing tests**

```ts
test('tour completes one lap in 65–80 s', () => {
  const lapSec = track.length / TOUR_SPEED; expect(lapSec).toBeGreaterThanOrEqual(65); expect(lapSec).toBeLessThanOrEqual(80);
  expect(tourPose(track, h, 0).lookAt.distanceTo(tourPose(track, h, lapSec).lookAt)).toBeLessThan(1);
});
test('tour camera never dips into the ground', () => {
  for (let t = 0; t < 80; t += 0.5) { const p = tourPose(track, h, t).position; expect(p.y).toBeGreaterThan(h.heightAt(p.x, p.z) + 1.5); }
});
test('camera is kept above the hillside', () => {
  const p = clampAboveGround(new Vector3(0, -50, 0), h); expect(p.y).toBeCloseTo(h.heightAt(0, 0) + 2, 5);
});
test('resize keeps the aspect ratio', () => {
  const cam = new PerspectiveCamera(70, 1), calls: number[][] = [];
  resizeViewport(cam, { setSize: (w, hh) => calls.push([w, hh]) }, 390, 844);
  expect(cam.aspect).toBeCloseTo(390 / 844, 5); expect(calls.at(-1)).toEqual([390, 844]);
});
```

- [ ] **Step 2:** Run — expect FAIL.
- [ ] **Step 3:** Implement; `tourPose` applies `clampAboveGround` with clearance 1.5 so crests cannot clip the camera. `main.ts` measures `buildMs` from page start to first frame and shows it in the HUD.
- [ ] **Step 4:** Run `npx vitest run` — all PASS. Run `npm run dev` and check by eye: road continuous, no terrain over the road, summit temple visible, mountains on the horizon, HUD draw calls ≤ 150.
- [ ] **Step 5:** Commit `feat: Olympus world viewer with tour and fly cameras`.

### Task 10: Shareable build and owner check

**Files:**
- Modify: `vite.config.ts` (add `viteSingleFile()`)
- Create: `docs/terrain-check.md` (what the owner should look at)

- [ ] **Step 1:** `npm run build` — expect one `dist/index.html` under 3 MB with no external script requests (`grep -c "src=\"http" dist/index.html` → 0).
- [ ] **Step 2:** Open `dist/index.html` in headless Chrome (Playwright, SwiftShader); expect no page errors, HUD shows a load time, and a screenshot in tour mode shows road, terrain and sky.
- [ ] **Step 3:** Publish `dist/index.html` as the "Myth Karts terrain test" artifact. `docs/terrain-check.md` lists for the owner: load time on their laptop (goal: about 10 s or less), FPS in tour mode (goal: 60, 30 minimum), lap time shown (goal: 65–80 s), and how the scale feels.
- [ ] **Step 4:** Commit `build: single-file terrain test`.
