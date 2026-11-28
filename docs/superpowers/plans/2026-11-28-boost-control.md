# Boost Control Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drifting stores boost, holding `Shift` spends it, and the race screen shows what is stored.

**Architecture:** The drift rules in `src/drive/drift.ts` gain a stored amount and a "burning" flag beside the pad timer. Handling, effects and the race screen read them; resets carry the stored amount over.

**Tech Stack:** TypeScript 5 (strict), three.js 0.170, Vite 6, Vitest 2 (globals; jsdom per file).

**Spec:** `docs/superpowers/specs/2026-11-28-boost-control-design.md`

## Global Constraints

- Either `Shift` boosts; `Space` drifts.
- Ending a drift by letting go of `Space` stores 0.6, 1.1 or 1.7 s; a wall or low speed stores nothing. Capacity 3.4 s.
- Burning: top 56 m/s (hill adjusted), 40 m/s² with or without gas, no jump, drains in driving time.
- Not spent while braking, reversing, or while a pad boost runs.
- Pads unchanged: fire at once, jump the speed, 0.9 s.
- Stored boost survives wall hits, `R`, water and view changes; a new race empties it.
- Bar: five blocks of 0.68 s; a block lights only when full, except that any stored boost lights one; faded blocks show what a drift would add; label `SHIFT` when stored > 0, else `BOOST`.
- Key help reads `Space drift · Shift boost`.
- No `filter` or blur; 30 FPS or better on Intel UHD 617. No new dependencies.
- Tests: `. ~/.nvm/nvm.sh && nvm use 22 >/dev/null && npm test`; build: same prefix, `npm run build`.

## Review Focus

- Tapping `Shift` after a crash: speed returns only by acceleration, never by a jump.
- `Shift` with an empty bar: no speed, flames or speed lines.
- `Shift` held while braking, reversing or crossing a pad: stored boost is not used up.
- A drift released when the bar is full or while burning: capped at 3.4 s, nothing lost below the cap.
- Float leftovers: a drained bar reads exactly 0 and shows no block.

---

### Task 1: Boost rules

**Files:** Modify `src/drive/drift.ts`, `src/drive/input.ts` (type only), `src/drive/handling.ts`, `src/drive/step.ts`; Test `tests/drift.test.ts`, `tests/driveStep.test.ts`

**Interfaces:**
- Produces: `DriveInput.boost?: boolean`; `DriftState` gains `stored: number` and `burning: boolean` (both in `NO_DRIFT`); `boost` and `kick` now belong to pads only; `BOOST_CAPACITY = 3.4`; `isBoosting(s: Pick<DriftState, 'boost' | 'burning'>): boolean`.

- [ ] **Step 1: Write the failing tests.** In `tests/drift.test.ts`, replace the tests `release gives the boost…`, `boost ignores grass, braking ends it` and `a drift that ends because…` with:

```ts
const shift: DriveInput = { throttle: false, brake: false, steer: 0, boost: true };
const full = { ...fast, stored: 3.4 };

test('letting go stores the boost, without firing it', () => {
  const out = run(run(fast, hold, 2), gas, STEP);
  expect([out.drift, out.boost, out.burning]).toEqual([0, 0, false]);
  expect(out.stored).toBeCloseTo(1.7, 9); expect(out.speed).toBeLessThanOrEqual(45);
});
test('the bar holds 3.4 s', () => expect(run(run({ ...fast, stored: 3 }, hold, 2), gas, STEP).stored).toBe(3.4));
test('Shift spends stored boost in driving time, and letting go keeps the rest', () => {
  const half = run(full, shift, 1);
  expect(half.stored).toBeCloseTo(2.4, 6); expect(half.burning).toBe(true);
  expect(run(half, gas, 1).stored).toBe(half.stored);
});
test('burning pushes at 40 m/s² up to 56 without gas or a jump', () => {
  const crawl = { ...still, speed: 10, vz: 10, stored: 3.4 };
  const first = stepKart(crawl, shift, 0, 1);
  expect(first.speed).toBeCloseTo(10 + 40 * STEP, 9);
  expect(run(full, shift, 1).speed).toBeCloseTo(56, 6);
  expect(run(run(full, shift, 1), gas, 3).speed).toBeCloseTo(45, 1);
});
test('an empty bar does nothing and drains to exactly zero', () => {
  expect(run(fast, { ...gas, boost: true }, 0.5)).toEqual(run(fast, gas, 0.5));
  const out = run({ ...fast, stored: 0.6 }, shift, 1);
  expect([out.stored, out.burning]).toEqual([0, false]);
});
test('braking, reversing and pad boosts use none of it', () => {
  const braking = run(full, { throttle: false, brake: true, steer: 0, boost: true }, 0.3);
  expect([braking.stored, braking.burning]).toEqual([3.4, false]);
  expect(run({ ...still, speed: -5, stored: 2 }, shift, STEP).stored).toBe(2);
  const pad = run({ ...full, boost: 0.5 }, { ...gas, boost: true }, 0.4);
  expect([pad.stored, pad.burning]).toEqual([3.4, false]);
});
test('boost ignores grass, and braking ends a pad boost', () => {
  expect(run(run(full, shift, 1), shift, 0.5, true).speed).toBeCloseTo(56, 6);
  expect(run({ ...fast, boost: 1 }, { throttle: false, brake: true, steer: 0 }, STEP).boost).toBe(0);
});
test('boosting and drifting happen together', () => {
  const both = run(full, { ...hold, boost: true }, 0.8);
  expect([both.drift, both.burning]).toEqual([1, true]); expect(both.charge).toBeGreaterThan(0.7);
});
test('a drift that ends because the kart slowed down stores nothing', () => {
  let s = run(fast, hold, 2);
  for (let i = 0; i < 1200 && s.drift; i++) s = stepKart(s, { throttle: false, brake: false, steer: 1, drift: true }, 0, 1);
  expect(s.drift).toBe(0); expect(s.speed).toBeLessThan(9); expect(s.stored).toBe(0);
});
```

Add to `tests/driveStep.test.ts`:

```ts
test('a wall hit keeps stored boost, and holding Shift carries on after the speed loss', () => {
  const i = 600, s = track.samples[i], heading = Math.atan2(s.tangent.x, s.tangent.z) + 1.57;
  let f = footing(i, { x: s.pos.x + s.normal.x * 19, z: s.pos.z + s.normal.z * 19, heading, speed: 45, vx: Math.sin(heading) * 45, vz: Math.cos(heading) * 45, stored: 3.4 });
  const burn: DriveInput = { ...gas, boost: true };
  let hit = false;
  for (let k = 0; k < 120 && !hit; k++) { const next = step(f, burn, 0); hit = next.hit; f = next; }
  const after = f.state.speed;
  expect(after).toBeLessThan(40); expect(f.state.stored).toBeGreaterThan(2);
  for (let k = 0; k < 30; k++) { f = step(f, burn, 0); expect(f.state.speed).toBeLessThanOrEqual(after + 40 * (k + 1) / 120 + 1e-9); }
});
test('being put back on the road keeps stored boost', () => {
  const wet = createDriveStep(track, { ...ground, mustReturn: () => true }, limits);
  const back = wet(footing(600, { speed: 20, stored: 2 }), gas, 1);
  expect([back.returned, back.state.stored, back.state.speed]).toEqual([true, 2, 0]);
});
```

- [ ] **Step 2:** Run `npm test tests/drift.test.ts tests/driveStep.test.ts`. Expected: the new tests FAIL (`stored` undefined).
- [ ] **Step 3: Implement.** In `stepDrift`, a released drift adds `boostFor(charge)` to `stored`, capped; it no longer sets `boost` or `kick`. `burning` = `Shift` held, not braking, `speed >= 0`, pad timer at 0 and `stored > 0`; while burning subtract `STEP`, treating less than 1e-9 as 0. In `stepKart`, burning drives toward the boost cap at 40 m/s² with or without gas and suppresses coasting. In `step.ts`, the returned state keeps `stored`.
- [ ] **Step 4:** Run the whole suite. Expected: PASS.
- [ ] **Step 5:** Commit `feat: drifts store boost and Shift spends it`.

### Task 2: Keys, resets and effects

**Files:** Modify `src/drive/input.ts`, `src/drive/session.ts`, `src/drive/effects.ts`, `src/main.ts`, `index.html` (key help); Test `tests/driveInput.test.ts`, `tests/driveSession.test.ts`, `tests/effects.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: `createDriveKeys().read()` returns `boost` too.

- [ ] **Step 1: Write the failing tests.** In `tests/driveInput.test.ts`, replace `Shift and Space drift…` and add `boost: false` to the `losing focus` expectation:

```ts
test('Space drifts and either Shift boosts; losing focus releases them', () => {
  for (const [code, want, not] of [['Space', 'drift', 'boost'], ['ShiftLeft', 'boost', 'drift'], ['ShiftRight', 'boost', 'drift']] as const) {
    const k = createDriveKeys(); expect(k.down(code)).toBe(true);
    expect([k.read()[want], k.read()[not]]).toEqual([true, false]);
    k.clear(); expect(k.read()[want]).toBe(false);
  }
});
```

`tests/driveSession.test.ts`:

```ts
test('stored boost survives R and a view change, shows flames when spent, and a new race empties it', () => {
  const d = createDrive(track, heights, water), camera = new PerspectiveCamera(); d.enter(camera);
  const flames = d.group.getObjectByName('flames')!;
  for (let i = 0; i < 400; i++) d.tick(1 / 60, autodrive(d), camera);
  for (let i = 0; i < 40; i++) d.tick(1 / 60, { ...gas, steer: -1, drift: true }, camera);
  d.tick(1 / 60, gas, camera);
  const stored = d.state.stored; expect(stored).toBeGreaterThan(0.5); expect(flames.visible).toBe(false);
  d.reset(); expect(d.state.stored).toBe(stored);
  d.leave(); expect([d.state.stored, d.state.burning]).toEqual([stored, false]); d.enter(camera);
  d.tick(1 / 60, { ...gas, boost: true }, camera);
  expect(flames.visible).toBe(true); expect(d.state.stored).toBeLessThan(stored);
  for (let i = 0; i < 60 * 250 && !d.race.finished; i++) d.tick(1 / 60, autodrive(d), camera);
  expect(d.state.stored).toBeGreaterThan(0); d.raceAgain(); expect(d.state.stored).toBe(0);
}, 30000);
```

In `tests/effects.test.ts`, after the existing flames assertion add:

```ts
  e.update(0.016, kart, { ...idle, burning: true }); expect(e.flames.visible).toBe(true);
```

- [ ] **Step 2:** Run those three files. Expected: FAIL.
- [ ] **Step 3: Implement.** Map `Shift` to `boost`. `reset` and `leave` carry `stored` over. Flames, the chase camera's `boosting` and the speed lines use `isBoosting`. Key help: `3 drive · Space drift · Shift boost · R back to road`. If the scripted drift in the session test hits a wall, change its frame counts or direction, keep its assertions, and ledger a ruling.
- [ ] **Step 4:** Run the whole suite. Expected: PASS.
- [ ] **Step 5:** Commit `feat: Shift boosts, Space drifts, and stored boost survives resets`.

### Task 3: The bar on the race screen

**Files:** Modify `src/viewer/raceView.ts`, `src/viewer/raceHud.ts`, `index.html` (styles); Test `tests/raceView.test.ts`, `tests/raceHud.test.ts`

**Interfaces:**
- Consumes: `stored`, `drift`, `charge`, `BOOST_CAPACITY`, `boostFor`.
- Produces: `boostBar(s: Pick<DriftState, 'drift' | 'charge' | 'stored'>): { blocks: number; preview: number }` replaces `boostBlocks`; `RaceView` gains `preview: number` and `ready: boolean`. The label is `data-race="label"`; faded blocks have class `soon`.

- [ ] **Step 1: Write the failing tests.** In `tests/raceView.test.ts`, replace the two `boostBlocks` tests, and add `preview: 0, ready: false` to the racing expectation:

```ts
const bar = (stored: number, drift: 0 | 1 = 0, charge = 0) => boostBar({ stored, drift, charge });
test('a block lights only when full, except the first', () => {
  expect([0, 0.01, 0.6, 1.36, 1.7, 3.39, 3.4].map((s) => bar(s).blocks)).toEqual([0, 1, 1, 2, 2, 4, 5]);
});
test('faded blocks show what letting go would add', () => {
  expect(bar(1.7, 1, 1.5)).toEqual({ blocks: 2, preview: 2 });
  expect(bar(0, 1, 0.5)).toEqual({ blocks: 0, preview: 0 });
  expect(bar(0, 1, 0.8)).toEqual({ blocks: 0, preview: 1 });
  expect(bar(3, 1, 9)).toEqual({ blocks: 4, preview: 1 });
  expect(bar(1.7, 0, 9)).toEqual({ blocks: 2, preview: 0 });
});
test('pad boosts are not on the bar, and the label is ready only with stored boost', () => {
  const race = startRace(0, 1000);
  const pad = raceView(race, { ...NO_DRIFT, boost: 0.9, speed: 50 }, null);
  expect([pad.blocks, pad.ready]).toEqual([0, false]);
  expect(raceView(race, { ...NO_DRIFT, stored: 0.6, speed: 50 }, null).ready).toBe(true);
});
```

In `tests/raceHud.test.ts`, add `preview: 0, ready: false` to `view`, and:

```ts
test('faded blocks follow the lit ones, and the label says Shift when there is boost', () => {
  const { hud, $ } = setup();
  const classes = () => [...$('blocks').children].map((b) => b.className);
  hud.update({ ...view, blocks: 2, preview: 2, ready: true });
  expect(classes()).toEqual(['on', 'on', 'soon', 'soon', '']); expect($('label').textContent).toBe('SHIFT');
  hud.update({ ...view, blocks: 2, preview: 0, ready: true }); expect(classes()).toEqual(['on', 'on', '', '', '']);
  hud.update(view); expect($('label').textContent).toBe('BOOST');
});
```

- [ ] **Step 2:** Run `npm test tests/raceView.test.ts tests/raceHud.test.ts`. Expected: FAIL, `boostBar` not exported.
- [ ] **Step 3: Implement.** Blocks for an amount: 0 when empty, else `max(1, floor(amount / 3.4 × 5 + 1e-6))`; `preview` is the blocks for the capped total minus the lit ones. `soon` blocks take the same colours as `on` at half opacity. Blocks are rewritten when either count changes.
- [ ] **Step 4:** Run the whole suite and the build. Expected: PASS; build succeeds.
- [ ] **Step 5:** Commit `feat: race screen shows stored boost`.

---

## Review

Code review by the `/code-review` skill on `main..issue-26-boost-control` (no reviewer subagents). The owner drives it in Chrome, including frame rate.
