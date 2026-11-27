# Olympus Water and Bridge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A lake in the middle of the Olympus loop, a river from it running under the road about 90 m after the start line into a pond, and a Toybox bridge carrying the road over the river.

**Architecture:** A pure `water` module describes the water bodies as a signed distance field (negative inside water) plus the bridge span on the track. The height field caps terrain near water so it slopes gently down to a flat shore and bed, raises stray natural dips above the water line, and switches the road carve off over the river. Thin mesh layers add a bridge (3 merged meshes) and one water plane.

**Tech Stack:** as the terrain plan: TypeScript 5 strict, three.js 0.170.0, Vite 6, Vitest 2.

**Spec:** `docs/superpowers/specs/2026-11-27-water-bridge-design.md` (approved). Builds on `docs/superpowers/plans/2026-11-27-olympus-terrain.md`.

## Global Constraints

- Track control points, lap length (2835 m) and lap time unchanged.
- One water level: `WATER_LEVEL = -4` (road at the crossing is about 0 m).
- Water colour `#3FB8E8` added to `PALETTE` as `water`.
- Lake about 260 m across in the middle of the loop; river about 28 m wide; crossing about 90 m after the start line, clear of the start arch (sample 0) and billboard 0 (170 m).
- Bridge: orange `PALETTE.orange` side girders, white railings, cream `#FFF7E6` piers and abutments; about 4 m from deck to water.
- Draw-call budget still ≤ 150 (water +1, bridge ≤ 3); world build still ≤ 1.5 s.
- No water anywhere except the lake, river and pond. Nothing scattered under water. Terrain never above the road, including at the bridge ends.

## Review

- Code review is always done with the `/code-review` skill. This replaces any other code reviewer, including reviewer subagents.
- The owner reviews the UI: how it looks and plays.

## Review Focus

1. **Bridge ends:** where the road carve switches back on, terrain must not rise through the road → road-above-terrain test re-run over the bridge span (Task 2).
2. **Natural dips elsewhere flooding** (the west dip reaches −4.4 m) → no-stray-water grid test (Task 2).
3. **Fly camera over the lake** must stay above the water, not sink to the lake bed → clamp test (Task 5).
4. **Trees on the shore line or in the river** → scatter test with the water rule (Task 3).
5. **The tour camera crossing the bridge** must not clip the railings or dip under the deck → tour-over-bridge test (Task 5).

---

## File Structure

```
src/config.ts                 + WATER_LEVEL, PALETTE.water
src/terrain/water.ts          NEW water bodies (SDF), bridgeSpan
src/terrain/heightField.ts    water cap, dip floor, road carve off over the river
src/terrain/tileGeometry.ts   sand colour on shores
src/scenery/scatter.ts        + minHeight rule
src/scenery/props.ts          trees/rocks keep out of water
src/track/bridgeMesh.ts       NEW bridge deck, girders, railings, piers, abutments
src/world/waterMesh.ts        NEW water plane with drifting ripple texture
src/world/world.ts            adds water + bridge, tick(dt)
src/viewer/cameras.ts         clamp above water as well as ground
src/main.ts                   calls world.tick(dt)
tests/water.test.ts, tests/bridge.test.ts   NEW; heightField/terrainTiles/scatter/cameras tests extended
```

### Task 1: Water bodies

**Files:** Create `src/terrain/water.ts`; modify `src/config.ts`. Test: `tests/water.test.ts`.

**Interfaces:**
- Produces in `config.ts`: `WATER_LEVEL = -4`, `PALETTE.water = 0x3fb8e8`.
- Produces: `type WaterModel = { level: number; sdf(x: number, z: number): number }` — signed horizontal distance in metres to the nearest water edge, negative inside water. `buildWater(seed: number): WaterModel`.
  - Lake: centre `(40, 300)`, radius `130 + 15 * fbm2D(n, x/80, z/80, 3)`.
  - River: closed-no, centripetal `CatmullRomCurve3` through `(40,170) (70,80) (90,-14) (110,-110) (130,-230)`, sampled every 4 m; half-width `14 + 2 * fbm2D(n, x/50, z/50, 2)`.
  - Pond: centre `(130, -230)`, radius `70 + 10 * fbm2D(...)`.
  - `sdf` = min of the three.
- Produces: `bridgeSpan(track: TrackModel, water: WaterModel, reach = BRIDGE_REACH): { start: number; end: number }` — the contiguous sample range (indices, `start <= end`, no wrap needed here) whose sample position has `sdf < reach`; `BRIDGE_REACH = 18`. Throws if there is not exactly one such run.

- [ ] **Step 1: Write the failing tests** (`tests/water.test.ts`)

```ts
const water = buildWater(WORLD_SEED), track = buildTrack(OLYMPUS_POINTS);
test('lake, river and pond are water; the map corners are not', () => {
  expect(water.sdf(40, 300)).toBeLessThan(-100);
  expect(water.sdf(90, -14)).toBeLessThan(-8);
  expect(water.sdf(130, -230)).toBeLessThan(-50);
  expect(water.sdf(-800, -600)).toBeGreaterThan(300);
});
test('the river crosses the road exactly once, about 90 m after the start', () => {
  const runs = countRuns(track.samples.map(s => water.sdf(s.pos.x, s.pos.z) < 0));
  expect(runs).toBe(1);
  const span = bridgeSpan(track, water), mid = track.samples[(span.start + span.end) >> 1].dist;
  expect(mid).toBeGreaterThan(70); expect(mid).toBeLessThan(110);
});
test('bridge span is clear of the start arch and billboard 0', () => {
  const span = bridgeSpan(track, water);
  expect(track.samples[span.start].dist).toBeGreaterThan(30);
  expect(track.samples[span.end].dist).toBeLessThan(170 - 20);
});
test('water stays away from the road except at the crossing', () => {
  const span = bridgeSpan(track, water, 60);
  track.samples.forEach((s, i) => { if (i < span.start || i > span.end) expect(water.sdf(s.pos.x, s.pos.z)).toBeGreaterThan(40); });
});
test('sdf is continuous and deterministic', () => {
  expect(buildWater(WORLD_SEED).sdf(12, 34)).toBe(water.sdf(12, 34));
  expect(Math.abs(water.sdf(80.5, 40) - water.sdf(80, 40))).toBeLessThan(0.6);
});
```

(`countRuns(flags)` is a test helper counting maximal runs of `true` in the closed loop.)

- [ ] **Step 2:** `npx vitest run tests/water.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement. River distance: nearest of the sampled polyline segments (point-to-segment), 4 m spacing.
- [ ] **Step 4:** Run → PASS. If the span-position test fails, move only the river point `(90,-14)` along x by up to ±20 m.
- [ ] **Step 5:** Commit `feat: lake, river and pond as a water distance field`.

### Task 2: Terrain shaped by water

**Files:** Modify `src/terrain/heightField.ts`, `tests/heightField.test.ts`, `tests/roadMesh.test.ts`.

**Interfaces:**
- Consumes: `WaterModel`, `bridgeSpan`, `WATER_LEVEL`.
- Changes: `buildHeightField(road: RoadField, seed: number, water: WaterModel = buildWater(seed)): HeightField`. Existing callers keep working.

Recipe (applied in this order; `d = water.sdf(x, z)`):

```
floored  = smax(natural, WATER_LEVEL + 1.5, k = 3)          // no stray water
cap      = d < 0 ? WATER_LEVEL - min(-d * 0.25, 6)           // bed: 6 m deep at most
                 : WATER_LEVEL + 1 + 0.3 * d                  // shore rises at 30 %
shaped   = smin(floored, cap, k = 4)
wRoad    = (1 - smoothstep(CARVE_INNER, CARVE_OUTER, road.distance)) * smoothstep(8, BRIDGE_REACH, d)
height   = lerp(shaped, road.roadHeight - 0.3, wRoad)
```

(`smin`/`smax` are the polynomial smooth min/max; module-private helpers.)

- [ ] **Step 1: Write the failing tests** (add to `tests/heightField.test.ts`; change the existing under-road test to skip samples inside `bridgeSpan(track, water)`):

```ts
test('the river runs under the bridge', () => {
  const span = bridgeSpan(track, water), s = track.samples[(span.start + span.end) >> 1];
  expect(h.heightAt(s.pos.x, s.pos.z)).toBeLessThan(WATER_LEVEL - 1);
});
test('the lake is deep and the shore is gentle', () => {
  expect(h.heightAt(40, 300)).toBeLessThan(WATER_LEVEL - 4);
  // walk out of the lake: first dry ground is grass-gentle, not a cliff
  for (let x = 40; x < 260; x += 2) if (h.heightAt(x, 300) > WATER_LEVEL + 1) { expect(h.slopeAt(x, 300)).toBeLessThan(0.5); break; }
});
test('no water anywhere except the lake, river and pond', () => {
  for (let x = -950; x < 1080; x += 16) for (let z = -700; z < 1340; z += 16)
    if (water.sdf(x, z) > 25) expect(h.heightAt(x, z)).toBeGreaterThan(WATER_LEVEL + 0.5);
});
```

And in `tests/roadMesh.test.ts`, add: `test('bridge span: road stays above the terrain at full resolution', ...)` — every road and curb vertex of samples `span.start - 30 … span.end + 30` is above `h.heightAt`.

- [ ] **Step 2:** Run `npx vitest run tests/heightField.test.ts tests/roadMesh.test.ts` → the new tests FAIL.
- [ ] **Step 3:** Implement the recipe.
- [ ] **Step 4:** Run `npx vitest run` → all PASS (existing mountain-edge, shoulder, determinism tests included). If "under the road" fails just outside the span, widen `smoothstep(8, BRIDGE_REACH, d)` to `smoothstep(10, BRIDGE_REACH + 4, d)` and let the bridge mesh cover the extra samples (Task 4 uses the same reach).
- [ ] **Step 5:** Commit `feat: terrain slopes down to the lake and river; road carve opens for the bridge`.

### Task 3: Shores and scenery

**Files:** Modify `src/terrain/tileGeometry.ts`, `src/scenery/scatter.ts`, `src/scenery/props.ts`; tests in `tests/terrainTiles.test.ts`, `tests/scatter.test.ts`.

**Interfaces:**
- `colourFor` rule order becomes: road dirt; **`height < WATER_LEVEL + 1.2` → dirt (sand)**; snow; rock; grassDark; grass. Signature unchanged.
- `ScatterRules` gains optional `minHeight?: number` (default `-Infinity`). `TREE_RULES.minHeight = WATER_LEVEL + 2`, `ROCK_RULES.minHeight = WATER_LEVEL + 0.5`.

- [ ] **Step 1: Write the failing tests**

```ts
test('shores are sand', () => { expect(colourFor(WATER_LEVEL + 0.5, 0.1, 500, 0).getHexString()).toBe('d9b77a'); });
test('no tree or rock stands in or at the edge of the water', () => {
  for (const t of trees) expect(t.y).toBeGreaterThanOrEqual(WATER_LEVEL + 2);
  const rocks = scatter(h, road, mulberry32(2), 300, ROCK_RULES);
  for (const r of rocks) expect(r.y).toBeGreaterThanOrEqual(WATER_LEVEL + 0.5);
});
```

(`trees` in `scatter.test.ts` switches to `TREE_RULES`.)

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `npx vitest run` → PASS (tree count still > 1200).
- [ ] **Step 5:** Commit `feat: sandy shores; trees and rocks stay out of the water`.

### Task 4: The bridge

**Files:** Create `src/track/bridgeMesh.ts`. Test: `tests/bridge.test.ts`.

**Interfaces:**
- Consumes: `TrackModel`, `HeightField`, `WaterModel`, `bridgeSpan`, `ROAD_HALF_WIDTH`, `CURB_WIDTH`.
- Produces: `createBridge(track: TrackModel, h: HeightField, water: WaterModel): Group` named `bridge`, at most 3 meshes named `bridge-orange`, `bridge-white`, `bridge-cream`, all `castShadow`/`receiveShadow`. Tests build it as `const bridge = createBridge(track, h, water), span = bridgeSpan(track, water)`.
  - Deck: for each sample `span.start - 3 … span.end + 3`, a slab from `y - 0.05` down to `y - 1.2`, lateral `±(ROAD_HALF_WIDTH + CURB_WIDTH + 0.4)`; outer faces and underside **orange** (girders).
  - Railings (**white**): posts `0.25 × 1.1 × 0.25` every 3 m on both edges plus a top rail ribbon `0.2 × 0.15`.
  - Piers (**cream**): pairs of cylinders radius 0.9 at lateral ±6 every 16 m along the span (not within 6 m of the ends), from `h.heightAt - 1` up to the deck underside.
  - Abutments (**cream**): one box at each end, full deck width, 3 m long, from the deck underside down to `h.heightAt - 1`.

- [ ] **Step 1: Write the failing tests**

```ts
test('the bridge is at most 3 draw calls', () => expect(bridge.children.filter(c => c instanceof Mesh).length).toBeLessThanOrEqual(3));
test('deck clears the water by at least 2.5 m mid-span', () => {
  const mid = track.samples[(span.start + span.end) >> 1];
  expect(mid.pos.y - 1.2 - WATER_LEVEL).toBeGreaterThanOrEqual(2.5);
});
test('the deck covers every sample where the ground falls away under the road', () => {
  track.samples.forEach((s, i) => { if (h.heightAt(s.pos.x, s.pos.z) < s.pos.y - 1.2) { expect(i).toBeGreaterThanOrEqual(span.start - 3); expect(i).toBeLessThanOrEqual(span.end + 3); } });
});
test('piers stand in the river bed', () => {
  const cream = bridge.getObjectByName('bridge-cream') as Mesh; cream.geometry.computeBoundingBox();
  expect(cream.geometry.boundingBox!.min.y).toBeLessThan(WATER_LEVEL);
});
test('railings run along both sides at rail height', () => {
  const white = bridge.getObjectByName('bridge-white') as Mesh, mid = track.samples[(span.start + span.end) >> 1];
  const p = white.geometry.getAttribute('position'); let left = false, right = false;
  for (let i = 0; i < p.count; i++) { const lat = track.lateral(p.getX(i), p.getZ(i), track.nearestIndex(p.getX(i), p.getZ(i), (span.start + span.end) >> 1));
    if (lat > ROAD_HALF_WIDTH + CURB_WIDTH) left = true; if (lat < -ROAD_HALF_WIDTH - CURB_WIDTH) right = true; }
  expect(left && right).toBe(true);
  white.geometry.computeBoundingBox(); expect(white.geometry.boundingBox!.max.y).toBeGreaterThan(mid.pos.y + 1);
});
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (build per-material vertex lists, `mergeGeometries` as in `props.ts`). **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: Toybox bridge where the road crosses the river`.

### Task 5: Water surface, world, cameras, ship

**Files:** Create `src/world/waterMesh.ts`; modify `src/world/world.ts`, `src/viewer/cameras.ts`, `src/main.ts`, `docs/terrain-check.md`; tests in `tests/cameras.test.ts`.

**Interfaces:**
- Produces: `createWaterSurface(): { mesh: Mesh; tick(dt: number): void }` — one `PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE)` at `WATER_LEVEL`, centred on `TERRAIN_CENTER`, `MeshStandardMaterial({ color: PALETTE.water, roughness: 0.25, transparent: true, opacity: 0.85 })`, `receiveShadow`; a canvas ripple texture (white wavy dashes) repeated every 24 m, drifting 0.6 m/s; headless → no texture, tick is a no-op.
- `World` gains `water: WaterModel` and `tick(dt: number): void`; `buildWorld` adds the bridge and water surface.
- `clampAboveGround(pos, h, minClearance)` clamps to `max(h.heightAt, WATER_LEVEL) + minClearance`.

- [ ] **Step 1: Write the failing tests**

```ts
test('camera over the lake stays above the water', () => {
  const p = clampAboveGround(new Vector3(40, -20, 300), h); expect(p.y).toBeCloseTo(WATER_LEVEL + 2, 5);
});
test('tour camera crossing the bridge rides above the railings', () => {
  const span = bridgeSpan(track, water);
  for (let d = track.samples[span.start].dist - 20; d < track.samples[span.end].dist + 20; d += 1) {
    const p = tourPose(track, h, (d + CAMERA_DISTANCE) / TOUR_SPEED).position, road = track.pointAt(d); // camera rides 14 m behind
    expect(p.y).toBeGreaterThan(road.y + 1.1 + 1);
  }
});
```

- [ ] **Step 2:** Run → first test FAILS (camera sinks to the lake bed).
- [ ] **Step 3:** Implement the clamp change, water surface, world wiring and `world.tick(dt)` in the frame loop.
- [ ] **Step 4:** `npx vitest run` → all PASS; `npx tsc --noEmit` clean; `npm run build` → single `dist/index.html`, no external scripts.
- [ ] **Step 5:** Headless check (Playwright + SwiftShader, as in terrain Task 10): screenshots at the bridge (tour, ~2.5 s) and over the lake (fly, high); no page errors; HUD draw calls ≤ 150.
- [ ] **Step 6:** Republish the "Myth Karts terrain test" artifact; add lake/bridge lines to `docs/terrain-check.md`.
- [ ] **Step 7:** Commit `feat: water surface, bridge in the world, camera stays above water`.
