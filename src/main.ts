import { cuesFor, type Moment } from './audio/cues';
import { createBreakReminder } from './game/breakReminder';
import { createBossScreen, isBossKey } from './viewer/bossScreen';
import { createTouchControls } from './viewer/touch';
import { createSound } from './audio/sound';
import { PCFSoftShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { TOUR_SPEED } from './config';
import { isBoosting } from './drive/drift';
import { createGround } from './drive/ground';
import { createLimits } from './drive/limits';
import { adjustSettings, createDriveKeys } from './drive/input';
import { createDrive } from './drive/session';
import { countLabel, flowKey, flowTick, initialFlow, type Command } from './game/flow';
import { createOnlineGame } from './game/online';
import { createGarage } from './game/garage';
import { customDesign, encodeBuild } from './karts/custom';
import { designById, ROSTER } from './karts/roster';
import { createShowcase, type ShowcaseCount } from './karts/showcase';
import { connectRace } from './net/client';
import { createBestLap } from './platform/bestLap';
import { createKartChoice, createMemory } from './platform/choice';
import { createPortal } from './platform/portal';
import { mountOrExplain, pickPixelRatio } from './platform/display';
import { createQuality, QUALITY } from './platform/quality';
import { FlyCamera, resizeViewport, tourPose } from './viewer/cameras';
import { alternatingCost, frameCost } from './viewer/frameCost';
import { Hud } from './viewer/hud';
import { isPlainKey, panelShown, raceKey, takesFromPage, viewKey } from './viewer/keys';
import { createRaceHud } from './viewer/raceHud';
import { createGarageScreen } from './viewer/garageScreen';
import { createLobbyScreen, serverAddress } from './viewer/lobbyScreen';
import { hudScale, raceView } from './viewer/raceView';
import { createScreens } from './viewer/screens';
import { speedLineOpacity } from './viewer/speedLines';
import { createViewMemory, type ViewMode } from './viewer/viewMemory';
import { buildWorld } from './world/world';

const container = document.getElementById('game')!;
let renderer: WebGLRenderer | null = null;

const ok = mountOrExplain(container, () => {
  renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  return renderer;
});

if (ok && renderer) start(renderer);
else document.getElementById('hud')?.remove();

function start(r: WebGLRenderer) {
  r.setPixelRatio(pickPixelRatio(window.devicePixelRatio));
  const quality = createQuality();
  r.outputColorSpace = SRGBColorSpace;
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFSoftShadowMap;
  container.appendChild(r.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(70, window.innerWidth / Math.max(window.innerHeight, 1), 0.5, 4000);
  const world = buildWorld(scene);
  const fly = new FlyCamera(camera, world.heights);
  const hud = new Hud(document.getElementById('hud')!);

  const showcase = createShowcase(world.track);
  scene.add(showcase.group);

  const drive = createDrive(world.track, world.heights, world.water, { bots: 7, items: true });
  scene.add(drive.group, drive.others, drive.extras, drive.powers);
  const speedLines = document.getElementById('lines')!;
  const driveKeys = createDriveKeys();
  const normalFov = camera.fov;
  // the finish card's buttons stand for keys
  const raceHud = createRaceHud(document.getElementById('race')!, (code) =>
    (code !== 'double' && online.state().screen === 'race' ? online.key(code) : pressFlow(code)));
  const bestLap = createBestLap(() => window.localStorage);
  /** Laps of this race already offered as the best. */
  let lapsOffered = 0;
  let statsAsked = false;
  const kartChoice = createKartChoice(() => window.localStorage);
  let flow = initialFlow(ROSTER.indexOf(designById(kartChoice.get())));
  const screens = createScreens(document.getElementById('screens')!, (code) => pressFlow(code));

  const playerName = createMemory('myth-karts-name', () => window.localStorage);
  const garage = createGarage(createMemory('myth-karts-garage', () => window.localStorage));
  let inGarage = false;
  /** Coins paid for the race on screen. */
  let paid = 0;
  const garageScreen = createGarageScreen(document.getElementById('garage')!, garage, { changed() {}, close: () => { inGarage = false; } });
  /** The chosen kart with its parts. */
  const chosenDesign = () => customDesign(ROSTER[flow.choice].id, garage.build(ROSTER[flow.choice].id));
  const invite = new URLSearchParams(location.search).get('room') ?? '';
  const raceWorld = { track: world.track, ground: createGround(world.track, world.heights, world.water), limits: createLimits(world.track, world.water) };
  const online = createOnlineGame(raceWorld, { use: (field, designs) => drive.use(field, designs) }, connectRace);
  const lobbyScreen = createLobbyScreen(document.getElementById('lobby')!, {
    join: (name, room) => {
      playerName.set(name);
      const body = ROSTER[flow.choice].id;
      online.join(serverAddress(location), name, body, room, encodeBuild(garage.build(body)));
    },
    start: () => online.start(),
    configure: (settings) => online.configure(settings),
    back: () => online.back(),
  }, { name: playerName.get() ?? '', code: invite });
  if (invite) online.open(); // opened from a friend's link

  const sound = createSound(() => new AudioContext(), createMemory('myth-karts-muted', () => window.localStorage));
  const muteButton = document.getElementById('mute')!;
  const showMute = () => {
    muteButton.textContent = sound.muted() ? '🔇' : '🔊';
    muteButton.setAttribute('aria-pressed', String(sound.muted()));
  };
  showMute();
  muteButton.addEventListener('click', () => { sound.unlock(); sound.toggle(); showMute(); muteButton.blur(); });
  window.addEventListener('pointerdown', () => sound.unlock());
  document.addEventListener('visibilitychange', () => sound.hide(document.hidden || boss.up()));
  const boss = createBossScreen(document.getElementById('boss')!, (hidden) => {
    driveKeys.clear();
    sound.hide(hidden);
  });
  const reminder = createBreakReminder(createMemory('myth-karts-reminder', () => window.localStorage));
  const note = document.getElementById('breaknote')!;
  note.addEventListener('click', () => reminder.dismiss());
  const touch = createTouchControls(document.getElementById('touch')!, { down: (code) => driveKeys.down(code), up: (code) => driveKeys.up(code) });
  const touchScreen = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  document.body.classList.toggle('touch', touchScreen);
  /** An ad is showing: the game is silent, still and deaf. */
  let adShowing = false, doubled = false, between = false;
  const portal = createPortal(import.meta.env.VITE_PORTAL, window, (on) => {
    adShowing = on;
    driveKeys.clear();
    sound.hide(on || boss.up());
  });
  /** What the last frame sounded from. */
  let heard: Moment = { count: null, power: undefined, hits: 0, finished: false, screen: '' };

  let mode: ViewMode = 'title';
  let tourStart = performance.now();
  const viewBeforeKarts = createViewMemory();
  const lapSec = world.track.length / TOUR_SPEED;

  const resize = () => {
    resizeViewport(camera, r, window.innerWidth, window.innerHeight);
    const scale = hudScale(window.innerWidth, window.innerHeight);
    raceHud.scale(scale);
    document.getElementById('screens')!.style.setProperty('--s', String(scale));
  };
  window.addEventListener('resize', resize);
  resize();

  /** Applies a quality step to the resolution and shadows. */
  function applyQuality(step: number) {
    const q = QUALITY[step];
    // below 1 the picture is drawn smaller than the screen, whatever the screen
    r.setPixelRatio(Math.min(pickPixelRatio(window.devicePixelRatio), q.ratio));
    world.setShadows(q.shadows, q.trees);
    world.setMeadow(q.meadow);
    hud.showQuality(step, q);
    resize();
  }
  applyQuality(quality.step());

  fly.attach(r.domElement, () => mode === 'fly');
  window.addEventListener('keydown', (e) => {
    // typing in a box is not driving
    if (e.target instanceof HTMLElement && e.target.matches('input, select')) return;
    if (isBossKey(e)) return boss.toggle();
    if (boss.up() || adShowing) return;
    sound.unlock();
    if (e.code === 'KeyM' && isPlainKey(e)) { sound.toggle(); showMute(); }
    // keys the game uses must not scroll or navigate the page
    if (takesFromPage(e)) e.preventDefault();
    if (online.state().screen !== 'off') {
      // online: driving keys in a race, and the online screens' own; no developer views
      if (online.state().screen === 'race') {
        const shortcut = !e.code.startsWith('Meta') && (e.metaKey || e.ctrlKey || e.altKey);
        if (!shortcut) driveKeys.down(e.code);
        if (isPlainKey(e) && e.code === 'KeyR') drive.reset();
        if (raceKey(e) === 'panel') statsAsked = !statsAsked;
      }
      if (isPlainKey(e)) online.key(e.code);
      return;
    }
    if (e.code === 'Digit3' && mode !== 'drive' && isPlainKey(e)) {
      if (flow.screen === 'title') pressFlow('Enter');
      else startDriving();
    }
    if (mode === 'drive') {
      // the Cmd key itself goes through, so that it can release the held keys
      const shortcut = !e.code.startsWith('Meta') && (e.metaKey || e.ctrlKey || e.altKey);
      if (!shortcut && driveKeys.down(e.code)) e.preventDefault();
      if (isPlainKey(e)) {
        if (e.code === 'KeyR' && flow.screen !== 'countdown') drive.reset();
        drive.settings = adjustSettings(drive.settings, e.code);
        pressFlow(e.code);
      }
      if (raceKey(e) === 'panel') statsAsked = !statsAsked;
    } else if (mode === 'title' && isPlainKey(e)) pressFlow(e.code);
    const view = viewKey(e);
    if (view && mode === 'drive') stopDriving();
    if (view === 'tour' && mode !== 'tour') { mode = 'tour'; tourStart = performance.now(); }
    if (view === 'fly' && mode !== 'fly') { mode = 'fly'; fly.syncFromCamera(); }
    if (view) showcase.setCount(0);
    if (e.code === 'KeyK' && isPlainKey(e)) cycleKarts();
    if (e.code === 'KeyP' && isPlainKey(e)) measureKarts();
    if (e.code === 'KeyN' && isPlainKey(e) && mode === 'karts') showcase.next();
  });

  window.addEventListener('keyup', (e) => driveKeys.up(e.code));
  window.addEventListener('blur', () => driveKeys.clear());

  function startDriving() {
    showcase.setCount(0);
    mode = 'drive';
    drive.enter(camera);
    raceHud.showNote();
  }

  /** Passes a key to the game's screens and does what they ask. */
  function pressFlow(code: string) {
    if (code === 'double') return void doubleCoins();
    // a portal may show an ad between one race and the next
    if (flow.screen === 'results' && (code === 'Enter' || code === 'NumpadEnter') && portal.ads) {
      if (between) return;
      between = true;
      return void portal.commercial().then(() => { between = false; advance(code); });
    }
    advance(code);
  }

  async function doubleCoins() {
    if (doubled || !paid) return;
    doubled = true;
    if (await portal.rewarded()) garage.bonus(paid), paid *= 2;
  }

  function advance(code: string) {
    if (code.startsWith('reminder-')) return reminder.enable(code === 'reminder-on');
    if (flow.screen === 'title' && code === 'KeyO' && !inGarage) return online.open();
    if (flow.screen === 'title' && code === 'KeyG') { inGarage = !inGarage; return; }
    if (flow.screen === 'title' && code === 'KeyT' && !inGarage) { drive.rules.teams = !drive.rules.teams; return; }
    if (inGarage) {
      // only the kart can be changed while the garage is open
      if (code === 'Backspace' || code === 'Escape') inGarage = false;
      if (!['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(code)) return;
    }
    const next = flowKey(flow, code, ROSTER.length);
    if (next.flow.choice !== flow.choice) kartChoice.set(ROSTER[next.flow.choice].id);
    flow = next.flow;
    obey(next.command);
  }

  function obey(command: Command) {
    if (command === 'restart') {
      drive.choose(ROSTER[flow.choice].id, garage.build(ROSTER[flow.choice].id));
      drive.restart();
      drive.hold();
      lapsOffered = 0;
      driveKeys.clear();
      startDriving();
    } else if (command === 'go') drive.go();
    else if (command === 'menu') {
      if (mode === 'drive') stopDriving();
      mode = 'title';
    }
  }

  /** Hides the player's kart, releases its keys and puts the normal field of view back. */
  function stopDriving() {
    drive.leave();
    driveKeys.clear();
    camera.fov = normalFov;
    camera.updateProjectionMatrix();
  }

  /** K: no karts → one → eight → none. */
  function cycleKarts() {
    // the title's own kart does not count as a step of this view
    const showing = mode === 'karts' ? showcase.count : 0;
    const next: ShowcaseCount = showing === 0 ? 1 : showing === 1 ? 8 : 0;
    showcase.setCount(next);
    if (next) {
      if (mode !== 'karts') viewBeforeKarts.save(mode, camera, tourStart);
      if (mode === 'drive') stopDriving();
      mode = 'karts';
    } else {
      ({ mode, tourStart } = viewBeforeKarts.restore(camera));
      if (mode === 'fly') fly.syncFromCamera();
      if (mode === 'drive') drive.enter(camera);
    }
  }

  /** Times the eight-kart view with and without the karts. Freezes the page for a few seconds. */
  function measureKarts() {
    const gl = r.getContext(), pixel = new Uint8Array(4), before = showcase.count;
    const draw = () => { r.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
    const savedPosition = camera.position.clone(), savedRotation = camera.quaternion.clone();
    showcase.setCount(8);
    showcase.tick(0, camera);
    world.tiles.update(camera.position);
    world.followSun(showcase.group.children[0].position);
    const timed = (visible: boolean) => () => { showcase.group.visible = visible; return frameCost(draw, 12); };
    const cost = alternatingCost(timed(false), timed(true), 5);
    showcase.group.visible = true;
    console.info(`[myth-karts] frame without karts ${cost.without.toFixed(1)} ms, with 8 karts ${cost.with.toFixed(1)} ms`);
    hud.showKartCost(cost.difference);
    showcase.setCount(before);
    camera.position.copy(savedPosition); camera.quaternion.copy(savedRotation);
  }

  // place the camera and refine nearby terrain before the first frame
  const first = tourPose(world.track, world.heights, 0);
  camera.position.copy(first.position); camera.lookAt(first.lookAt);
  world.tiles.update(camera.position);

  let last = performance.now(), frames = 0, fpsTime = last, fps = 0, loadMs = 0;
  const target = new Vector3();

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const elapsedMs = now - last;
    const dt = Math.min(elapsedMs / 1000, 0.1); last = now;
    const step = quality.frame(elapsedMs);
    if (step !== null) applyQuality(step);
    // behind the boss screen an offline race waits; an online one carries on at the server
    if ((boss.up() || adShowing) && online.state().screen !== 'race') return;
    let elapsed = 0;
    // an online race takes the screen when it begins, and gives it back when left
    const racing = online.state().screen === 'race';
    if (racing && mode !== 'drive') startDriving();
    else if (!racing && mode === 'drive' && online.state().screen !== 'off') { stopDriving(); mode = 'title'; }
    if (mode === 'tour') {
      elapsed = (now - tourStart) / 1000;
      const pose = tourPose(world.track, world.heights, elapsed);
      camera.position.copy(pose.position); camera.lookAt(pose.lookAt);
      target.copy(pose.lookAt);
    } else if (mode === 'title') {
      showcase.setCount(1);
      showcase.wear(chosenDesign());
      showcase.tick(dt, camera);
      camera.getWorldDirection(target).multiplyScalar(10).add(camera.position);
    } else if (mode === 'drive') {
      if (!racing) {
        const turn = flowTick(flow, dt, drive.race.finished);
        flow = turn.flow;
        obey(turn.command);
      }
      drive.tick(dt, driveKeys.read(), camera);
      online.frame(now);
      hud.showDrive(drive.state.speed, drive.settings);
      for (const { laps } = drive.race; !racing && lapsOffered < laps.length; lapsOffered++)
        if (bestLap.offer(laps[lapsOffered])) raceHud.pulseBest();
      const names = racing ? online.field()!.cast().map((c) => c.name) : null;
      const karts = drive.karts.map((k, i) => ({ ...k, name: names?.[i] ?? k.name, team: drive.field.karts[i].team }));
      const { power, team } = drive.field.karts[0];
      raceHud.update(raceView(drive.race, { ...drive.state, power, team }, bestLap.get(), karts));
      // each finished race pays once
      if (!drive.race.finished) { paid = 0; doubled = false; }
      else if (!paid) paid = garage.reward(drive.position);
      raceHud.earned(paid, portal.ads && paid > 0 && !doubled);
      target.copy(drive.group.position);
    } else if (mode === 'karts') {
      showcase.tick(dt, camera);
      camera.getWorldDirection(target).multiplyScalar(20).add(camera.position);
    } else {
      fly.step(dt);
      camera.getWorldDirection(target).multiplyScalar(40).add(camera.position);
      target.y = world.heights.heightAt(target.x, target.z);
    }
    raceHud.show(mode === 'drive');
    const chosen = ROSTER[flow.choice];
    lobbyScreen.show(online.state());
    garageScreen.show(mode === 'title' && inGarage ? ROSTER[flow.choice].id : null);
    screens.title(mode === 'title' && online.state().screen === 'off' && !inGarage ? { name: chosen.name, era: chosen.era, index: flow.choice, total: ROSTER.length, teams: drive.rules.teams, reminder: reminder.enabled() } : null);
    screens.count(mode !== 'drive' ? null : racing ? online.countLabel() : countLabel(flow));
    hud.place(panelShown(mode, statsAsked), mode === 'drive');
    const driving = mode === 'drive', kart = drive.state;
    const moment: Moment = {
      count: driving ? (racing ? online.countLabel() : countLabel(flow)) : null,
      power: driving ? drive.field.karts[0]?.power : undefined,
      hits: driving ? drive.hits : 0,
      finished: driving && drive.race.finished,
      screen: `${mode}:${online.state().screen}:${flow.choice}:${inGarage}`,
    };
    for (const cue of cuesFor(heard, moment)) sound.cue(cue);
    heard = moment;
    portal.playing(driving && !boss.up() && (racing ? online.field()?.phase() === 'racing' : flow.screen === 'racing'));
    if (driving) reminder.raced(now);
    note.hidden = !reminder.due(now) || (driving && !drive.race.finished);
    touch.show(touchScreen && driving);
    sound.update({ driving, speed: kart.speed, drifting: kart.drift !== 0, boosting: isBoosting(kart) });
    speedLines.style.opacity = String(mode === 'drive' ? speedLineOpacity(drive.state.speed, isBoosting(drive.state)) : 0);
    world.tiles.update(camera.position);
    world.followSun(target);
    world.tick(dt);
    r.render(scene, camera);

    if (!loadMs) loadMs = performance.now(); // page start → first frame
    frames++;
    if (now - fpsTime >= 500) { fps = (frames * 1000) / (now - fpsTime); frames = 0; fpsTime = now; }
    hud.update({
      loadMs, fps, drawCalls: r.info.render.calls, triangles: r.info.render.triangles, mode,
      lapSec: elapsed % lapSec, lap: Math.floor(elapsed / lapSec) + 1,
    });
  };
  requestAnimationFrame(frame);
  void portal.ready();
  console.info(`[myth-karts] world built in ${Math.round(world.buildMs)} ms`);
}
