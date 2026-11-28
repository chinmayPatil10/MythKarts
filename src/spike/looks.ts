/**
 * THROWAWAY SPIKE: compares the current look with a "Rich Toybox" look on the real
 * track and measures frame times. Not for main.
 */
import {
  BackSide, Color, DataTexture, DataUtils, DirectionalLight, Fog, HalfFloatType, InstancedMesh, LinearFilter,
  LinearMipmapLinearFilter, Material, Mesh, MeshLambertMaterial, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial,
  SphereGeometry, UniformsLib, UniformsUtils, Vector2, Vector3, type Camera, type WebGLRenderer,
} from 'three';
import { ROAD_HALF_WIDTH, TERRAIN_CENTER, TERRAIN_SIZE, WATER_LEVEL } from '../config';
import { mulberry32 } from '../core/random';
import type { World } from '../world/world';

const MAP_SIZE = 512;
const SUN_DIR = new Vector3(120, 180, 60).normalize();

/** Terrain height, smooth normal (x, z) and road distance, baked once on a 4 m grid. */
function bakeTerrainMap(world: World): DataTexture {
  const n = MAP_SIZE, cell = TERRAIN_SIZE / (n - 1);
  const minX = TERRAIN_CENTER.x - TERRAIN_SIZE / 2, minZ = TERRAIN_CENTER.z - TERRAIN_SIZE / 2;
  const ys = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) ys[j * n + i] = world.heights.heightAt(minX + i * cell, minZ + j * cell);
  const data = new Uint16Array(n * n * 4);
  const at = (i: number, j: number) => ys[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  const nv = new Vector3();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      nv.set(at(i - 1, j) - at(i + 1, j), 2 * cell, at(i, j - 1) - at(i, j + 1)).normalize();
      const k = (j * n + i) * 4;
      data[k] = DataUtils.toHalfFloat(ys[j * n + i]);
      data[k + 1] = DataUtils.toHalfFloat(nv.x);
      data[k + 2] = DataUtils.toHalfFloat(nv.z);
      data[k + 3] = DataUtils.toHalfFloat(world.road.distance(minX + i * cell, minZ + j * cell));
    }
  }
  const t = new DataTexture(data, n, n, RGBAFormat, HalfFloatType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Tileable value noise: R coarse, G medium, B fine, A second medium. */
function noiseTexture(): DataTexture {
  const n = 256, data = new Uint8Array(n * n * 4);
  const rng = mulberry32(99);
  const layer = (periods: number[]) => {
    const grids = periods.map((p) => Float32Array.from({ length: p * p }, () => rng()));
    return (u: number, v: number) => {
      let sum = 0, amp = 1, norm = 0;
      grids.forEach((g, o) => {
        const p = periods[o], x = u * p, y = v * p, ix = Math.floor(x), iy = Math.floor(y);
        const s = (t: number) => t * t * (3 - 2 * t), fx = s(x - ix), fy = s(y - iy);
        const q = (a: number, b: number) => g[(b % p) * p + (a % p)];
        const top = q(ix, iy) + (q(ix + 1, iy) - q(ix, iy)) * fx;
        const bot = q(ix, iy + 1) + (q(ix + 1, iy + 1) - q(ix, iy + 1)) * fx;
        sum += amp * (top + (bot - top) * fy); norm += amp; amp *= 0.55;
      });
      return sum / norm;
    };
  };
  const layers = [layer([4, 8, 16, 32]), layer([8, 16, 32, 64]), layer([32, 64, 128]), layer([6, 12, 24, 48])];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    layers.forEach((f, c) => { data[(j * n + i) * 4 + c] = Math.round(f(i / n, j / n) * 255); });
  }
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const MAP_UV = /* glsl */ `
  uniform sampler2D uMap_;
  uniform vec2 uMapMin;
  vec2 mapUv(vec2 xz) {
    return ((xz - uMapMin) / ${TERRAIN_SIZE.toFixed(1)}) * ${((MAP_SIZE - 1) / MAP_SIZE).toFixed(8)} + ${(0.5 / MAP_SIZE).toFixed(8)};
  }`;

function terrainMaterial(shared: Record<string, { value: unknown }>): Material {
  const m = new MeshLambertMaterial();
  const colour = (hex: number) => ({ value: new Color(hex) });
  const uniforms = {
    ...shared,
    cGrassA: colour(0x86d957), cGrassB: colour(0x4fb04a), cGrassC: colour(0xb5dc5a),
    cSand: colour(0xe8c98a), cWetSand: colour(0xb09263),
    cRockA: colour(0xc9bda8), cRockB: colour(0x93857a), cRockC: colour(0xdcc9a3), cSnow: colour(0xffffff),
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorld;
        uniform sampler2D uNoise;
        uniform vec3 cGrassA, cGrassB, cGrassC, cSand, cWetSand, cRockA, cRockB, cRockC, cSnow;
        ${MAP_UV}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 info = texture2D(uMap_, mapUv(vWorld.xz));
        vec3 smoothN = vec3(info.g, sqrt(max(1.0 - info.g * info.g - info.b * info.b, 0.0)), info.b);
        vec4 big = texture2D(uNoise, vWorld.xz / 310.0);
        vec4 mid = texture2D(uNoise, vWorld.xz / 47.0);
        vec4 fine = texture2D(uNoise, vWorld.xz / 9.0);
        float h = vWorld.y;
        float steep = 1.0 - smoothN.y;

        vec3 grass = mix(cGrassA, cGrassB, smoothstep(0.38, 0.66, big.r));
        grass = mix(grass, cGrassC, smoothstep(0.55, 0.75, mid.a) * 0.7);
        grass *= 0.86 + 0.28 * fine.b;
        grass *= 0.94 + 0.12 * mid.g;

        // layered cliffs: bands by height, wobbled by noise
        float band = h * 0.16 + mid.r * 3.0;
        vec3 rock = mix(cRockA, cRockB, smoothstep(0.35, 0.65, fract(band)));
        rock = mix(rock, cRockC, step(0.72, fract(band * 0.37)) * 0.8);
        rock *= 0.85 + 0.3 * fine.g;

        float rockAmount = smoothstep(0.15, 0.24, steep + (mid.g - 0.5) * 0.14);
        vec3 ground = mix(grass, rock, rockAmount);

        float shoulder = 1.0 - smoothstep(${(ROAD_HALF_WIDTH + 3).toFixed(1)}, ${(ROAD_HALF_WIDTH + 9).toFixed(1)}, info.a + (fine.g - 0.5) * 5.0);
        float beach = 1.0 - smoothstep(${(WATER_LEVEL + 0.7).toFixed(2)}, ${(WATER_LEVEL + 2.0).toFixed(2)}, h + (mid.g - 0.5) * 1.6);
        vec3 sand = mix(cWetSand, cSand, smoothstep(${(WATER_LEVEL - 0.1).toFixed(2)}, ${(WATER_LEVEL + 0.8).toFixed(2)}, h)) * (0.9 + 0.2 * fine.b);
        ground = mix(ground, sand, max(shoulder, beach));
        ground = mix(ground, cSnow, smoothstep(180.0, 215.0, h + (mid.r - 0.5) * 40.0) * (1.0 - rockAmount * 0.5));
        diffuseColor.rgb = ground;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec3 bumped = normalize(smoothN + vec3(fine.r - 0.5, 0.0, fine.a - 0.5) * (0.25 + rockAmount * 0.7));
        normal = normalize((viewMatrix * vec4(bumped, 0.0)).xyz);`);
  };
  return m;
}

const SKY_HAZE = new Color(0xcfe9ff);

function skyDome(noise: DataTexture): Mesh {
  const m = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: {
      uNoise: { value: noise }, uTime: { value: 0 }, uSun: { value: SUN_DIR },
      cTop: { value: new Color(0x3d9df0) }, cHorizon: { value: SKY_HAZE },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww; // always at the far plane
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoise;
      uniform float uTime;
      uniform vec3 uSun, cTop, cHorizon;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        vec3 col = mix(cHorizon, cTop, pow(up, 0.55));
        vec2 uv = d.xz / (up + 0.18) * 0.16 + vec2(uTime * 0.002, 0.0);
        float c = texture2D(uNoise, uv).r * 0.72 + texture2D(uNoise, uv * 2.7).g * 0.28;
        float cloud = smoothstep(0.52, 0.66, c) * smoothstep(0.02, 0.16, d.y);
        float shade = smoothstep(0.60, 0.80, c);
        col = mix(col, mix(vec3(1.0), vec3(0.80, 0.87, 0.97), shade), cloud);
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.9, 0.65) * (pow(s, 600.0) * 1.4 + pow(s, 12.0) * 0.12);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(new SphereGeometry(1, 24, 12), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 0.5; // after opaque terrain, so covered pixels cost nothing
  mesh.name = 'spike-sky';
  return mesh;
}

function waterMaterial(shared: Record<string, { value: unknown }>): ShaderMaterial {
  const m = new ShaderMaterial({
    transparent: true, fog: true,
    uniforms: UniformsUtils.clone(UniformsLib.fog),
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mvPosition = viewMatrix * vec4(vWorld, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform sampler2D uNoise;
      uniform float uTime;
      uniform vec3 uSun, cDeep, cShallow, cSky;
      varying vec3 vWorld;
      ${MAP_UV}
      void main() {
        vec2 p = vWorld.xz;
        vec4 a = texture2D(uNoise, p / 38.0 + vec2(uTime * 0.012, uTime * 0.005));
        vec4 b = texture2D(uNoise, p / 15.0 - vec2(uTime * 0.017, -uTime * 0.009));
        vec3 n = normalize(vec3((a.g - 0.5) + (b.a - 0.5) * 0.7, 2.6, (a.a - 0.5) + (b.g - 0.5) * 0.7));
        vec3 v = normalize(cameraPosition - vWorld);
        float depth = ${WATER_LEVEL.toFixed(1)} - texture2D(uMap_, mapUv(p)).r;
        float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 col = mix(cShallow, cDeep, smoothstep(0.3, 4.0, depth));
        col = mix(col, cSky, clamp(fresnel * 0.85 + 0.08, 0.0, 1.0));
        col += vec3(1.0, 0.95, 0.8) * pow(max(dot(reflect(-uSun, n), v), 0.0), 90.0) * 0.9;
        float foam = (1.0 - smoothstep(0.0, 0.75, depth)) * smoothstep(0.35, 0.6, b.b + 0.25 * sin(depth * 14.0 - uTime * 2.0));
        col = mix(col, vec3(1.0), foam * 0.85);
        gl_FragColor = vec4(col, mix(0.65, 0.95, smoothstep(0.0, 2.5, depth)) + foam * 0.2);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(m.uniforms, shared, {
    uSun: { value: SUN_DIR }, cDeep: { value: new Color(0x1173b8) }, cShallow: { value: new Color(0x4fd8d8) }, cSky: { value: new Color(0xa8dcff) },
  });
  return m;
}

export type Spike = { tick(dt: number): void; key(code: string): void };

type Hooks = { viewBridge(): void; resize(): void };

export function setupSpike(r: WebGLRenderer, scene: Scene, camera: Camera, world: World, hooks: Hooks): Spike {
  const t0 = performance.now();
  const noise = noiseTexture();
  const shared = {
    uMap_: { value: bakeTerrainMap(world) }, uNoise: { value: noise }, uTime: { value: 0 },
    uMapMin: { value: new Vector2(TERRAIN_CENTER.x - TERRAIN_SIZE / 2, TERRAIN_CENTER.z - TERRAIN_SIZE / 2) },
  };
  const bakeMs = Math.round(performance.now() - t0);

  const terrain = world.tiles.group.children as Mesh[];
  const oldTerrain = terrain[0].material;
  const newTerrain = terrainMaterial(shared);
  const water = scene.getObjectByName('water') as Mesh;
  const oldWater = water.material;
  const newWater = waterMaterial(shared);
  const sky = skyDome(noise);
  const oldBackground = scene.background, oldFog = scene.fog;
  const newFog = new Fog(SKY_HAZE.getHex(), 120, 1500);
  const leaves = scene.getObjectByName('tree-leaves') as InstancedMesh;
  const leafMat = leaves.material as MeshLambertMaterial;
  const oldLeaf = leafMat.color.clone();
  const rng = mulberry32(5), tint = new Color();
  const tints = Array.from({ length: leaves.count }, () => new Color().setHSL(0.26 + rng() * 0.12, 0.5 + rng() * 0.15, 0.26 + rng() * 0.14));
  const sun = scene.children.find((c): c is DirectionalLight => c instanceof DirectionalLight)!;

  let rich = false, benchmarking = false;
  const ratios = [1.5, 1.25, 1, 0.75];
  let ratio = Math.min(Math.max(window.devicePixelRatio || 1, 1), 1.5);

  const setLook = (value: boolean) => {
    rich = value;
    for (const t of terrain) t.material = rich ? newTerrain : oldTerrain;
    water.material = rich ? newWater : oldWater;
    if (rich) scene.add(sky); else scene.remove(sky);
    scene.background = rich ? null : oldBackground;
    scene.fog = rich ? newFog : oldFog;
    leafMat.color.copy(rich ? tint.set(0xffffff) : oldLeaf);
    for (let i = 0; i < leaves.count; i++) leaves.setColorAt(i, rich ? tints[i] : tint.set(0xffffff));
    leaves.instanceColor!.needsUpdate = true;
    leafMat.needsUpdate = true;
  };
  const setRatio = (value: number) => { ratio = value; r.setPixelRatio(value); hooks.resize(); };
  const setShadows = (on: boolean) => { sun.castShadow = on; };

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;right:12px;top:12px;max-width:480px;padding:10px 14px;background:rgba(255,255,255,.92);color:#1d2b53;border-radius:12px;font:600 14px/1.5 Fredoka,system-ui,sans-serif;box-shadow:0 2px 0 #1d2b53;white-space:pre-wrap';
  document.body.appendChild(panel);
  let results = '';
  const draw = () => {
    panel.style.display = window.innerWidth < 900 ? 'none' : '';
    panel.textContent = `PREVIEW (throwaway)\nLook: ${rich ? 'RICH TOYBOX' : 'CURRENT'}   (3)\nResolution: ${ratio}×   (4)\nShadows: ${sun.castShadow ? 'on' : 'off'}   (5)\nBridge view: 6   Measure all: 7\nPreview setup: ${bakeMs} ms${results}`;
  };

  /** Average frame time over `ms`, after letting shaders compile and settle. */
  const measure = async (ms: number) => {
    const frame = () => new Promise<number>((res) => requestAnimationFrame(res));
    await new Promise((res) => setTimeout(res, 700));
    const start = await frame();
    let now = start, count = 0;
    while (now - start < ms) { now = await frame(); count++; }
    return (now - start) / count;
  };
  /** True cost of a frame, free of the screen's 60/30 FPS steps: render and wait for the GPU. */
  const cost = (frames: number) => {
    const gl = r.getContext(), px = new Uint8Array(4);
    const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    r.render(scene, camera); wait();
    let cpu = 0;
    const start = performance.now();
    for (let i = 0; i < frames; i++) { const a = performance.now(); r.render(scene, camera); cpu += performance.now() - a; wait(); }
    return { total: (performance.now() - start) / frames, cpu: cpu / frames };
  };
  const benchmark = async () => {
    benchmarking = true;
    const before = { rich, ratio, shadows: sun.castShadow };
    hooks.viewBridge();
    const rows: string[] = [];
    for (const [look, px, sh] of [
      [false, 1.5, true], [false, 1.5, false], [false, 1, true],
      [true, 1.5, true], [true, 1.25, true], [true, 1, true], [true, 1, false],
    ] as [boolean, number, boolean][]) {
      setLook(look); setRatio(px); setShadows(sh);
      results = `\n\nMeasuring, don't touch…\n${rows.join('\n')}`; draw();
      const ms = await measure(3000);
      const c = cost(40);
      rows.push(`${look ? 'Rich   ' : 'Current'} ${px}× shadows ${sh ? 'on ' : 'off'}: ${(1000 / ms).toFixed(1)} FPS · work ${c.total.toFixed(1)} ms (CPU ${c.cpu.toFixed(1)})`);
      console.info(`[spike] ${rows[rows.length - 1]}`);
    }
    setLook(before.rich); setRatio(before.ratio); setShadows(before.shadows);
    results = `\n\nResults (${window.innerWidth}×${window.innerHeight}):\n${rows.join('\n')}`;
    benchmarking = false; draw();
  };

  setLook(false); draw();
  return {
    tick(dt) { shared.uTime.value += dt; (sky.material as ShaderMaterial).uniforms.uTime.value += dt; },
    key(code) {
      if (benchmarking) return;
      if (code === 'Digit3') setLook(!rich);
      else if (code === 'Digit4') setRatio(ratios[(ratios.indexOf(ratio) + 1) % ratios.length]);
      else if (code === 'Digit5') setShadows(!sun.castShadow);
      else if (code === 'Digit6') hooks.viewBridge();
      else if (code === 'Digit7') void benchmark();
      else return;
      draw();
    },
  };
}
