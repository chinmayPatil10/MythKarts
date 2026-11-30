import { Group, PerspectiveCamera } from 'three';
import { closeKarts } from '../karts/placement';
import { customDesign, parseBuild, statsFor, STOCK, type Build } from '../karts/custom';
import { type KartDesign, ROSTER } from '../karts/roster';
import type { HeightField } from '../terrain/heightField';
import type { WaterModel } from '../terrain/water';
import type { TrackModel } from '../track/trackModel';
import { createChaseCamera } from './camera';
import { isBoosting, NO_DRIFT } from './drift';
import { createEffects, kartPoints } from './effects';
import { createField, standings, type Field } from './field';
import { createGround } from './ground';
import { createItemVisuals } from './itemVisuals';
import { LAPS } from './race';
import { STEP } from './handling';
import { DEFAULT_SETTINGS, type DriveInput, type DriveSettings } from './input';
import { createKartView, type KartView } from './kartView';
import { createLimits } from './limits';

const MAX_FRAME = 0.1;
/** The order bots take karts in: the eras mixed. */
const BOT_ORDER = [0, 4, 8, 1, 5, 9, 2, 6, 10, 3, 7, 11];

/** The race as played: the field stepped at a fixed rate, its karts drawn, and the chase camera on the player. */
export function createDrive(track: TrackModel, heights: HeightField, water: WaterModel, options: { bots?: number; items?: boolean } = {}) {
  const ground = createGround(track, heights, water), chase = createChaseCamera(heights);
  /** The offline race's rules; a change takes effect at the next restart. */
  const rules = { items: !!options.items, teams: false };
  const local = createField(track, ground, createLimits(track, water), options.bots ?? 0, 1, LAPS, rules);
  /** The karts being driven and drawn: the offline race, or an online one. */
  type Karts = Pick<Field, 'karts' | 'step' | 'go' | 'restart' | 'putBack' | 'boxes'>;
  let field: Karts = local;
  const group = new Group(), others = new Group();
  group.name = 'player'; others.name = 'bots';
  group.visible = others.visible = false;
  const effects = createEffects(), powers = createItemVisuals(track);
  powers.group.visible = false;

  let views: KartView[] = [];
  /** Gives the karts these designs, the player's first. */
  const wear = (designs: KartDesign[]) => {
    if (views.length === designs.length && views.every((v, i) => v.design === designs[i])) return;
    for (const view of views) view.kart.dispose();
    const [mine, ...rest] = designs;
    group.clear(); others.clear();
    // the player's kart is drawn in `group`, which the camera follows
    views = [createKartView(mine, ground, group), ...rest.map((design) => createKartView(design, ground))];
    views[0].kart.setDetail(true);
    views[0].kart.group.add(effects.flames);
    effects.fit(kartPoints(mine.build('close')));
    for (const view of views.slice(1)) others.add(view.group);
  };
  /** Offline: the player's kart, and the bots in the others. */
  const dress = (mine: KartDesign) => wear([mine, ...BOT_ORDER.map((i) => ROSTER[i]).filter((d) => d.id !== mine.id).slice(0, local.karts.length - 1)]);
  dress(ROSTER[0]);

  let pending = 0, hits = 0, returns = 0, snap = true, held = false;
  /** The kart chosen for offline races. */
  let offline: KartDesign | undefined;
  const me = () => field.karts[0];

  const draw = (alpha: number, frame: number, camera?: PerspectiveCamera) => {
    field.karts.forEach((k, i) => views[i].stand(k.previous, k.state, k.index, alpha, frame, snap));
    if (!camera) return;
    const close = closeKarts(views.map((v) => v.group.position.distanceTo(camera.position)), 0);
    views.forEach((v, i) => v.kart.setDetail(close[i]));
  };
  const follow = (camera: PerspectiveCamera, settings: DriveSettings, dt: number) => chase.update(
    camera, { position: group.position, heading: views[0].drawn.heading, speed: views[0].drawn.speed, boosting: isBoosting(me().state) }, settings, dt, snap);
  /** Ends the hop and removes sparks and flames. */
  const calm = () => { views[0].settle(); effects.clear(); };
  const drawNow = () => { const was = snap; snap = true; draw(1, 0); snap = was; };

  return {
    group,
    /** The bots' karts: add to the scene beside `group`. */
    others,
    /** Sparks, which live in world space: add to the scene beside `group`. */
    extras: effects.sparks,
    /** Item boxes and power effects: add to the scene too. */
    powers: powers.group,
    rules,
    /** The karts being driven. */
    get field() { return field; },
    settings: { ...DEFAULT_SETTINGS } as DriveSettings,
    /** The player's kart, race and place. */
    get state() { return me().state; },
    get race() { return me().race; },
    get position() { return standings(field.karts).indexOf(0) + 1; },
    /** Every kart's name, drawn position and race, the player first. */
    get karts() { return field.karts.map((k, i) => ({ name: views[i].name, state: k.state, race: k.race })); },
    /** Changes the player's kart and its parts; the bots take other karts. */
    choose(id: string, build: Build = STOCK): void {
      offline = customDesign(id, build);
      local.karts[0].stats = statsFor(build);
      dress(offline);
      drawNow();
    },
    /** After the finish: everyone back to the grid for a new race. False, with nothing changed, before then. */
    raceAgain(): boolean {
      if (field !== local || !me().race.finished) return false;
      this.restart();
      return true;
    },
    /** Drives and draws an online race, with the player's kart first; null returns to the offline one. */
    use(online: Karts | null, designs: string[] = []): void {
      const mine = views[0].design;
      field = online ?? local;
      held = false; pending = 0; snap = true;
      if (online) wear(designs.map((d) => customDesign(d.split(':')[0], parseBuild(d.split(':')[1] ?? ''))));
      else dress(offline ?? mine);
      calm();
      drawNow();
    },
    /** Keeps every kart waiting, for the countdown. */
    hold(): void { held = true; },
    /** GO: the karts may move and every clock starts. */
    go(): void { held = false; pending = 0; field.go(); },
    /** Everyone back to the grid, whatever the state of the race. */
    restart(): void {
      field.restart();
      held = false;
      pending = 0; returns = 0; hits = 0;
      calm();
      drawNow();
      snap = true;
    },
    /** Times the player has been put back on the road without being asked. */
    get returns() { return returns; },
    /** Times the player has hit a wall. */
    get hits() { return hits; },
    enter(camera: PerspectiveCamera): void {
      group.visible = others.visible = effects.sparks.visible = powers.group.visible = true;
      snap = true;
      draw(1, 0, camera);
      follow(camera, this.settings, 0);
      snap = false;
    },
    /** Hides the karts and stops the player's, keeping its place and direction. The race pauses. */
    leave(): void {
      group.visible = others.visible = effects.sparks.visible = powers.group.visible = false;
      pending = 0;
      calm();
      if (field !== local) return; // an online kart is the server's business
      const k = me();
      k.touching = false;
      k.state = k.previous = { ...k.state, speed: 0, vx: 0, vz: 0, steer: 0, ...NO_DRIFT, stored: k.state.stored };
      drawNow();
    },
    /** Puts the player back on the road. */
    reset(): void { field.putBack(0); snap = true; calm(); draw(1, 0); },
    tick(dt: number, input: DriveInput, camera: PerspectiveCamera): void {
      const frame = Math.min(dt, MAX_FRAME);
      for (pending += held ? 0 : frame; pending >= STEP - 1e-9; pending -= STEP) {
        const drifting = me().state.drift;
        const [mine] = field.step(input, this.settings.hill);
        if (me().state.drift && !drifting) views[0].hop();
        if (mine.hit) hits++;
        if (mine.returned) { snap = true; returns++; calm(); }
      }
      const alpha = Math.min(1, Math.max(0, pending / STEP));
      draw(snap ? 1 : alpha, frame, camera);
      // a waiting kart's wheels still turn to the steering
      field.karts.forEach((k, i) => views[i].kart.update(frame, k.state.speed, k.state.steer));
      effects.update(frame, views[0].kart.group, me().state, camera.position);
      powers.update(frame, field.boxes(), field.karts, views.map((v) => v.group));
      follow(camera, this.settings, frame);
      snap = false;
    },
  };
}
