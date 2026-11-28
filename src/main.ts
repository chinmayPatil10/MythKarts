import { PCFSoftShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { TOUR_SPEED } from './config';
import { mountOrExplain, pickPixelRatio } from './platform/display';
import { FlyCamera, resizeViewport, tourPose } from './viewer/cameras';
import { Hud } from './viewer/hud';
import { buildWorld } from './world/world';
import { setupSpike } from './spike/looks';
import { setupKarts } from './spike/karts';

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
  r.outputColorSpace = SRGBColorSpace;
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFSoftShadowMap;
  container.appendChild(r.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(70, window.innerWidth / Math.max(window.innerHeight, 1), 0.5, 4000);
  const world = buildWorld(scene);
  const fly = new FlyCamera(camera, world.heights);
  const hud = new Hud(document.getElementById('hud')!);

  let mode: 'tour' | 'fly' = 'tour';
  let tourStart = performance.now();
  const lapSec = world.track.length / TOUR_SPEED;

  const resize = () => resizeViewport(camera, r, window.innerWidth, window.innerHeight);
  window.addEventListener('resize', resize);
  resize();

  fly.attach(r.domElement, () => mode === 'fly');
  const spike = setupSpike(r, scene, camera, world, {
    resize,
    viewBridge() {
      const pose = tourPose(world.track, world.heights, 54 / TOUR_SPEED);
      mode = 'fly'; camera.position.copy(pose.position); camera.lookAt(pose.lookAt); fly.syncFromCamera();
      world.tiles.update(camera.position);
    },
  });
  window.addEventListener('keydown', (e) => spike.key(e.code));
  const karts = setupKarts(r, scene, camera, world);
  window.addEventListener('keydown', (e) => karts.key(e.code));
  spike.key('Digit3'); // karts are shown in the Rich look
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Digit1' && mode !== 'tour') { mode = 'tour'; tourStart = performance.now(); }
    if (e.code === 'Digit2' && mode !== 'fly') { mode = 'fly'; fly.syncFromCamera(); }
  });

  // place the camera and refine nearby terrain before the first frame
  const first = tourPose(world.track, world.heights, 0);
  camera.position.copy(first.position); camera.lookAt(first.lookAt);
  world.tiles.update(camera.position);

  let last = performance.now(), frames = 0, fpsTime = last, fps = 0, loadMs = 0;
  const target = new Vector3();

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    let elapsed = 0;
    if (mode === 'tour') {
      elapsed = (now - tourStart) / 1000;
      const pose = tourPose(world.track, world.heights, elapsed);
      camera.position.copy(pose.position); camera.lookAt(pose.lookAt);
      target.copy(pose.lookAt);
    } else {
      fly.step(dt);
      camera.getWorldDirection(target).multiplyScalar(40).add(camera.position);
      target.y = world.heights.heightAt(target.x, target.z);
    }
    world.tiles.update(camera.position);
    world.followSun(target);
    world.tick(dt);
    spike.tick(dt);
    karts.tick(dt);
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
  console.info(`[myth-karts] world built in ${Math.round(world.buildMs)} ms`);
}
