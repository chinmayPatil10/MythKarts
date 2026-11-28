# Drifting and Boost Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drift with Shift or Space, earn three boost levels, drive over boost pads, and see sparks, flames, speed lines and a boost meter.

**Architecture:** Drift and boost are pure rules inside the fixed drive step. Effects (sparks, flames, pads, speed lines, meter) only read the kart state.

**Tech Stack:** TypeScript 5 strict, three.js 0.170.0, Vite 6, Vitest 2 (Node 22). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-28-drift-boost-design.md` (approved). Issue #5. Branch `issue-5-drifting`.

## Global Constraints

- Drift: key held, steering, speed above 14 m/s; direction = steering. Turn rate 2 × (0.8 × direction + 0.5 × steering) × the normal speed factor, eased over 0.2 s. Grip 7.5 → 2.5. Charge 1.4/s steering into it, else 0.8/s. Ends on release or below 9 m/s.
- Boost for charge above 0.7 / 1.4 / 2.4: 0.6 / 1.1 / 1.7 s. Speed at least 47.6 m/s, cap 56, both scaled by the hill factor. Longer of remaining and new. Ignores off-road; braking ends it.
- Grass pauses charge. A wall hit ends the drift, loses the charge, and the key must be pressed again; the boost survives.
- Pads: 12 %, 47 %, 80 % of the lap, 7 m wide, 10 m long, 0.9 s.
- Visuals: kart angle 0.4 rad, hop 0.5 m over 0.25 s, spark colours #DDDDDD, #5CC8FF, #FF9F1C, #FF4FD8, speed lines above 36 m/s, field of view +6° while boosting, no camera shake.
- At most 3 extra draw calls; 30 FPS or better.

## Review

- Code review is always done with the `/code-review` skill. This replaces any other code reviewer, including reviewer subagents.
- The owner reviews the UI: how it looks and plays.

## Review Focus

1. **Drift key held through a wall hit:** no new drift until it is released → step test (Task 2).
2. **Key release lost (Cmd, window switch):** clearing the keys ends the drift → input test (Task 1).
3. **Boosting into a wall:** never past the limit, never more than 1 m in a step → step test (Task 2).
4. **R or leaving drive mid-drift:** drift, boost, sparks and flames all clear → session test (Task 4).
5. **Reversing over a pad:** no boost → step test (Task 2).

---

## File Structure

```
src/drive/drift.ts        drift and boost state and rules
src/drive/pads.ts         where the boost pads are
src/drive/effects.ts      sparks and flames
src/track/boostPads.ts    pad artwork
src/viewer/speedLines.ts  overlay strength
Modify: src/drive/input.ts, handling.ts, ground.ts, step.ts, session.ts, camera.ts; src/world/world.ts; src/main.ts; src/viewer/hud.ts; index.html
Tests: tests/drift.test.ts, pads.test.ts, effects.test.ts; update driveInput, driveStep, driveSession, chaseCamera
```

---

### Task 1: Drift and boost rules

**Files:** Create `src/drive/drift.ts`; Modify `src/drive/input.ts`, `handling.ts`, `ground.ts` (`returnPose`), `session.ts` (`leave`); Test `tests/drift.test.ts`, `tests/driveInput.test.ts`.

**Interfaces (Produces):**

```ts
// drift.ts
export type DriftState = { drift: -1 | 0 | 1; charge: number; lean: number /* −1..1, eased toward drift */; boost: number /* seconds left */; latch: boolean /* key must be released */ };
export const NO_DRIFT: DriftState;
export const BOOST_TOP = 56, BOOST_FLOOR = 47.6;
export const boostFor: (charge: number) => 0 | 0.6 | 1.1 | 1.7;
export function stepDrift(s: DriftState, input: DriveInput, speed: number, offRoad: boolean): DriftState; // one STEP, including boost countdown
// handling.ts: KartState = {…existing} & DriftState
// input.ts: DriveInput gains `drift?: boolean`; ShiftLeft, ShiftRight, Space are driving keys
```

In `stepKart`: update drift first (with the incoming speed); while `boost > 0` the cap is `56 × hill factor`, speed is at least `min(47.6 × hill factor, cap)`, extra speed bleeds at 18; braking sets `boost` to 0. Turn = `steering × (1 − 0.5·|lean|) + 0.8·lean` (equals the spec's blend at full lean and plain steering at none). Grip = `7.5 − 5·|lean|`. `lean` moves toward `drift` by `STEP / 0.2`. `returnPose` and `leave` spread `NO_DRIFT`.

- [ ] **Step 1: Write the failing tests** (also add `...NO_DRIFT` to the test states in `handling.test.ts` and `limits.test.ts`, and `drift: false` to the expected value in the focus-loss input test)

```ts
const still: KartState = { x: 0, z: 0, vx: 0, vz: 0, heading: 0, speed: 0, steer: 0, ...NO_DRIFT };
const gas: DriveInput = { throttle: true, brake: false, steer: 0 }, hold: DriveInput = { throttle: true, brake: false, steer: 1, drift: true };
const run = (s: KartState, input: DriveInput, seconds: number, offRoad = false) => { for (let i = 0; i < Math.round(seconds / STEP); i++) s = stepKart(s, input, 0, 1, offRoad); return s; };
const fast = run(still, gas, 10);
test('starts only when steering above 14 m/s', () => {
  expect(run(run(still, gas, 0.5), hold, 0.05).drift).toBe(0); expect(run(fast, { ...gas, drift: true }, 0.1).drift).toBe(0);
  expect(run(fast, hold, 0.05).drift).toBe(1); expect(run(fast, { ...hold, steer: -1 }, 0.05).drift).toBe(-1);
});
test('charge grows faster steering into it, and pauses on grass', () => {
  const d = run(fast, hold, 0.5); expect(d.charge).toBeCloseTo(0.7, 1);
  expect(run(d, { ...hold, steer: 0 }, 0.5).charge - d.charge).toBeCloseTo(0.4, 1);
  expect(run(d, hold, 0.5, true).charge).toBeCloseTo(d.charge, 5);
});
test('boost levels', () => expect([0.7, 0.71, 1.41, 2.41].map(boostFor)).toEqual([0, 0.6, 1.1, 1.7]));
test('release gives the boost: speed jumps, tops out at 56, then falls back', () => {
  const d = run(fast, hold, 2), out = run(d, gas, STEP);
  expect(out.drift).toBe(0); expect(out.boost).toBeCloseTo(1.7, 1); expect(out.speed).toBeGreaterThanOrEqual(47.6);
  expect(run(out, gas, 1).speed).toBeCloseTo(56, 1); expect(run(out, gas, 3).speed).toBeCloseTo(45, 1);
});
test('boost ignores grass, braking ends it', () => {
  const b = run(run(fast, hold, 1.2), gas, STEP);
  expect(run(b, gas, 0.3, true).speed).toBeGreaterThan(47);
  expect(run(b, { throttle: false, brake: true, steer: 0 }, STEP).boost).toBe(0);
});
test('the drift turn eases in and tightens the corner, and grip loosens', () => {
  const first = stepKart(fast, hold, 0, 1), full = run(fast, hold, 0.3);
  expect(full.lean).toBeCloseTo(1, 5); expect(first.lean).toBeCloseTo(STEP / 0.2, 5);
  const rate = (s: KartState, i: DriveInput) => (stepKart(s, i, 0, 1).heading - s.heading) / STEP;
  const turning = run(fast, { ...gas, steer: 1 }, 0.3);
  expect(rate(full, hold)).toBeGreaterThan(rate(turning, { ...gas, steer: 1 }) * 1.2);
  expect(Math.abs(rate(first, hold) - rate(fast, { ...gas, steer: 1 }))).toBeLessThan(0.2);
});
test('slowing below 9 m/s ends the drift', () => expect(run(run(fast, hold, 0.3), { throttle: false, brake: true, steer: 1, drift: true }, 2).drift).toBe(0));
test('a latched key starts nothing until released', () => {
  const latched = { ...fast, latch: true };
  expect(run(latched, hold, 0.5).drift).toBe(0); expect(run(run(latched, gas, STEP), hold, 0.1).drift).toBe(1);
});
// driveInput.test.ts
test('Shift and Space drift, and losing focus releases them', () => {
  for (const code of ['ShiftLeft', 'ShiftRight', 'Space']) { const k = createDriveKeys(); expect(k.down(code)).toBe(true); expect(k.read().drift).toBe(true); k.clear(); expect(k.read().drift).toBe(false); }
});
```

- [ ] **Step 2:** `npx vitest run tests/drift.test.ts tests/driveInput.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implement the changes.
- [ ] **Step 4:** `npm test` — Expected: all pass.
- [ ] **Step 5:** Commit `feat: drift and boost rules`.

### Task 2: Pads and walls in the step

**Files:** Create `src/drive/pads.ts`; Modify `src/drive/step.ts`; Test `tests/pads.test.ts`, `tests/driveStep.test.ts`.

**Interfaces:** `export const PAD_FRACTIONS = [0.12, 0.47, 0.8]; export const PAD_HALF_WIDTH = 3.5, PAD_HALF_LENGTH = 5; export const padSamples: (track) => TrackSample[]; export function onPad(pads: TrackSample[], x: number, z: number): boolean;`

In the step: if the wall result is `touching`, set `drift` 0, `charge` 0, `latch` true. After the wall, if on a pad with speed above 0, `boost = max(boost, 0.9)`.

- [ ] **Step 1: Write the failing tests**

```ts
const pads = padSamples(track);
test('three pads on dry road away from the bridge and start', () => {
  expect(pads.length).toBe(3);
  for (const p of pads) { expect(p.dist).toBeGreaterThan(170); expect(onPad(pads, p.pos.x, p.pos.z)).toBe(true);
    expect(onPad(pads, p.pos.x + p.normal.x * 3.4, p.pos.z + p.normal.z * 3.4)).toBe(true);
    expect(onPad(pads, p.pos.x + p.normal.x * 3.7, p.pos.z + p.normal.z * 3.7)).toBe(false);
    expect(onPad(pads, p.pos.x + p.tangent.x * 6, p.pos.z + p.tangent.z * 6)).toBe(false); }
});
// driveStep.test.ts
const footing = (i: number, extra: Partial<KartState>): Footing => ({ state: { ...ground.returnPose(i), ...extra }, index: i, touching: false });
test('a pad boosts a kart driving forwards, not one reversing', () => {
  const p = padSamples(track)[0], i = track.nearestIndex(p.pos.x, p.pos.z);
  expect(step(footing(i, { speed: 30 }), gas, 1).state.boost).toBeCloseTo(0.9, 5);
  expect(step(footing(i, { speed: -5 }), { throttle: false, brake: true, steer: 0 }, 1).state.boost).toBe(0);
});
test('a wall hit ends the drift, keeps the boost, and the key must be pressed again', () => {
  const i = 600, s = track.samples[i], held: DriveInput = { throttle: true, brake: false, steer: 1, drift: true };
  let f = footing(i, { x: s.pos.x + s.normal.x * 21.4, z: s.pos.z + s.normal.z * 21.4, speed: 30, drift: 1, charge: 2, lean: 1, boost: 1 });
  f = step(f, held, 0);
  expect([f.state.drift, f.state.charge, f.state.latch]).toEqual([0, 0, true]); expect(f.state.boost).toBeGreaterThan(0.9);
  for (let k = 0; k < 120; k++) f = step(f, held, 0);
  expect(f.state.drift).toBe(0);
});
test('boosting hard into walls never passes a limit or jumps', () => {
  for (const i of [100, 600, 1000]) for (const angle of [1.57, -1.57]) {
    const s = track.samples[i]; let f = footing(i, { heading: Math.atan2(s.tangent.x, s.tangent.z) + angle, speed: 56, boost: 5 });
    for (let k = 0; k < 240; k++) { const next = step(f, gas, 1);
      expect(Math.abs(track.lateral(next.state.x, next.state.z, next.index))).toBeLessThan(limits.limitAt(next.state.x, next.state.z, next.index) + 0.15);
      expect(Math.hypot(next.state.x - f.state.x, next.state.z - f.state.z)).toBeLessThan(1); f = next; }
  }
}, 30_000);
```

- [ ] **Step 2:** `npx vitest run tests/pads.test.ts tests/driveStep.test.ts` — Expected: new tests FAIL.
- [ ] **Step 3:** Implement `pads.ts` and the step changes.
- [ ] **Step 4:** `npm test` — Expected: all pass.
- [ ] **Step 5:** Commit `feat: boost pads and drifting against walls`.

### Task 3: Effects

**Files:** Create `src/drive/effects.ts`, `src/track/boostPads.ts`, `src/viewer/speedLines.ts`; Modify `src/drive/camera.ts`, `src/world/world.ts`; Test `tests/effects.test.ts`, `tests/chaseCamera.test.ts`.

**Interfaces:**

```ts
export const sparkColour: (charge: number) => number;
export function createEffects(): { sparks: InstancedMesh /* 'sparks', world space */; flames: Mesh /* 'flames', child of the kart */; update(dt: number, kart: Object3D, state: DriftState & { speed: number }): void; clear(): void };
export const boostMeter: (s: DriftState) => { value: number /* 0..1 */; colour: number };
export function createBoostPads(track: TrackModel): Mesh; // 'boost-pads'
export const speedLineOpacity: (speed: number, boosting: boolean) => number;
// camera.ts: ChaseTarget gains `boosting?: boolean`; extra 6° eased by 1 − e^(−5·dt), immediate on snap
```

Sparks: 80 small cubes; two per frame from the rear wheels while drifting, living 0.35 s. Flames: two cones merged, behind the exhausts, visible while boosting. Meter: boosting → 1, orange; drifting → `min(charge / 2.4, 1)` in the spark colour; else 0. Speed lines: boosting 0.55, else `clamp((speed − 36) / 45, 0, 1)`.

- [ ] **Step 1: Write the failing tests**

```ts
test('spark colours by level', () => expect([0, 0.8, 1.5, 2.5].map(sparkColour)).toEqual([0xdddddd, 0x5cc8ff, 0xff9f1c, 0xff4fd8]));
test('sparks only while drifting, flames only while boosting, clear removes both', () => {
  const e = createEffects(), kart = new Group(), idle = { ...NO_DRIFT, speed: 30 };
  const lit = () => { const m = new Matrix4(); let n = 0; for (let i = 0; i < e.sparks.count; i++) { e.sparks.getMatrixAt(i, m); if (m.determinant() !== 0) n++; } return n; };
  e.update(0.016, kart, idle); expect(lit()).toBe(0); expect(e.flames.visible).toBe(false);
  e.update(0.016, kart, { ...idle, drift: 1, charge: 1 }); expect(lit()).toBeGreaterThan(0);
  e.update(0.016, kart, { ...idle, boost: 1 }); expect(e.flames.visible).toBe(true);
  e.clear(); expect(lit()).toBe(0); expect(e.flames.visible).toBe(false);
  for (let i = 0; i < 200; i++) e.update(0.016, kart, { ...idle, drift: 1 }); expect(e.sparks.count).toBe(80);
  for (let i = 0; i < 40; i++) e.update(0.016, kart, idle); expect(lit()).toBe(0);
});
test('meter and speed lines', () => {
  expect(boostMeter(NO_DRIFT).value).toBe(0); expect(boostMeter({ ...NO_DRIFT, drift: 1, charge: 1.2 }).value).toBeCloseTo(0.5, 5);
  expect(boostMeter({ ...NO_DRIFT, boost: 0.2 })).toEqual({ value: 1, colour: 0xff9f1c });
  expect(speedLineOpacity(30, false)).toBe(0); expect(speedLineOpacity(45, false)).toBeCloseTo(0.2, 5); expect(speedLineOpacity(10, true)).toBe(0.55);
});
test('pads are one mesh lying on the road', () => {
  const m = createBoostPads(track); expect(m.name).toBe('boost-pads');
  const p = m.geometry.getAttribute('position');
  for (let k = 0; k < p.count; k++) { const i = track.nearestIndex(p.getX(k), p.getZ(k)), s = track.samples[i];
    expect(Math.abs(track.lateral(p.getX(k), p.getZ(k), i))).toBeLessThanOrEqual(3.51); expect(Math.abs(p.getY(k) - s.pos.y)).toBeLessThan(0.7); expect(p.getY(k)).toBeGreaterThan(s.pos.y - 0.6); }
});
// chaseCamera.test.ts
test('a boost widens the view 6° more', () => {
  const c = new PerspectiveCamera(), cam = createChaseCamera(flat);
  cam.update(c, { ...target(0, 56), boosting: true }, DEFAULT_SETTINGS, 0.016, true); expect(c.fov).toBeCloseTo(88, 5);
  cam.update(c, target(0, 56), DEFAULT_SETTINGS, 2); expect(c.fov).toBeCloseTo(82, 1);
});
```

- [ ] **Step 2:** `npx vitest run tests/effects.test.ts tests/chaseCamera.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implement the modules; add the pads in `buildWorld`. Pad vertices follow the road height at each point, 0.07 m above it.
- [ ] **Step 4:** `npm test` — Expected: all pass.
- [ ] **Step 5:** Commit `feat: sparks, flames, pads and speed lines`.

### Task 4: Wiring

**Files:** Modify `src/drive/session.ts`, `src/main.ts`, `src/viewer/hud.ts`, `index.html`; Test `tests/driveSession.test.ts`.

**Interfaces:** the session adds `effects` to its group's parent via `group.userData`-free field `extras: Object3D` (add `drive.extras` to the scene), and exposes `state` as before.

The kart child is drawn turned by `0.4 × lean` and hops `0.5 × sin` over 0.25 s when a drift starts. `reset`, `leave` and safety returns call `effects.clear()`. HUD: `showDrive(speed, settings, meter)` sets a bar `data-hud="boost"` (width `value × 100 %`, background the colour). `index.html` gains the bar, a `#lines` overlay (the driving test's repeating conic gradient, opacity set each frame, 0 outside drive mode) and key help `Shift / Space drift`.

- [ ] **Step 1: Write the failing test**

```ts
test('drifting shows effects, and R or leaving clears drift, boost and effects', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  const flames = d.group.getObjectByName('flames')!; expect(d.extras.name).toBe('sparks');
  for (let i = 0; i < 45; i++) d.tick(1 / 60, gas, camera);
  for (let i = 0; i < 25; i++) d.tick(1 / 60, { ...gas, steer: 1, drift: true }, camera);
  expect(d.state.drift).toBe(1); expect(d.group.children[0].rotation.y).toBeGreaterThan(0.2);
  for (let i = 0; i < 2; i++) d.tick(1 / 60, gas, camera);
  d.reset(); expect([d.state.drift, d.state.boost, flames.visible]).toEqual([0, 0, false]); expect(d.group.children[0].rotation.y).toBe(0);
  for (let i = 0; i < 45; i++) d.tick(1 / 60, { ...gas, steer: 1, drift: true }, camera);
  d.leave(); expect([d.state.drift, d.state.boost]).toEqual([0, 0]); expect(d.extras.visible).toBe(false);
});
```

- [ ] **Step 2:** `npx vitest run tests/driveSession.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implement the wiring.
- [ ] **Step 4:** `npm test` and `npm run build` — Expected: all pass; build succeeds.
- [ ] **Step 5:** Commit `feat: drifting and boost in drive mode`.

## Finish

- [ ] Run `/code-review` on the branch and fix what matters.
- [ ] Owner drives it in Chrome: drift feel, boosts, pads, effects, frame rate.
- [ ] Ask the owner before pushing; open the pull request for #5 and merge when approved.
