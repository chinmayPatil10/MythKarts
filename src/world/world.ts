import { Color, DirectionalLight, Fog, HemisphereLight, Scene, type Vector3 } from 'three';
import { SHADOW_MAP_SIZE, WORLD_SEED } from '../config';
import { createMeadow } from '../scenery/meadow';
import { createProps } from '../scenery/props';
import { buildHeightField, type HeightField } from '../terrain/heightField';
import { buildRoadField, type RoadField } from '../terrain/roadField';
import { buildWater, type WaterModel } from '../terrain/water';
import { createBridge } from '../track/bridgeMesh';
import { createLimits } from '../drive/limits';
import { createBarriers } from '../track/barriers';
import { createBoostPads } from '../track/boostPads';
import { sharedUniforms, SUN_OFFSET } from './shared';
import { createSky, HAZE } from './sky';
import { terrainMaterial } from './terrainMaterial';
import { bakeTerrainMap, noiseTexture } from './textures';
import { createWaterSurface } from './waterMesh';
import { TerrainTiles } from '../terrain/terrainTiles';
import { OLYMPUS_POINTS } from '../track/olympus';
import { createRoadMeshes } from '../track/roadMesh';
import { buildTrack, type TrackModel } from '../track/trackModel';

export type World = {
  track: TrackModel;
  heights: HeightField;
  road: RoadField;
  water: WaterModel;
  tiles: TerrainTiles;
  /** Time to build every world mesh, in ms. */
  buildMs: number;
  /** Moves the shadow-casting sun so its shadow box covers `target`. */
  followSun(target: Vector3): void;
  /** Shadow map size (0 turns shadows off), and whether trees cast them. */
  setShadows(size: number, trees: boolean): void;
  /** Shows or hides the small plants by the road. */
  setMeadow(visible: boolean): void;
  /** Per-frame animation: water and clouds. */
  tick(dt: number): void;
};

/** Where the haze starts and where it is full (m): far hills stay clear. */
const HAZE_FROM = 350, HAZE_FULL = 2600;
const SHADOW_HALF = 90;

export function buildWorld(scene: Scene): World {
  const t0 = performance.now();
  scene.background = new Color(HAZE);
  scene.fog = new Fog(HAZE, HAZE_FROM, HAZE_FULL);

  const track = buildTrack(OLYMPUS_POINTS);
  const road = buildRoadField(track);
  const water = buildWater(WORLD_SEED);
  const heights = buildHeightField(road, WORLD_SEED, water);

  const shared = sharedUniforms(bakeTerrainMap(heights, road), noiseTexture());
  const tiles = new TerrainTiles(heights, road, terrainMaterial(shared));
  const meadow = createMeadow(track, heights, road, WORLD_SEED);
  scene.add(
    meadow,
    tiles.group, createRoadMeshes(track), createBridge(track, heights, water), createWaterSurface(shared), createSky(shared),
    createBarriers(track, heights, createLimits(track, water)), createBoostPads(track),
    createProps(track, heights, road, WORLD_SEED),
  );

  // warm sun against cool shade
  scene.add(new HemisphereLight(0xbfdcff, 0x6f8f45, 1.35));
  const sun = new DirectionalLight(0xffe8bc, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  Object.assign(sun.shadow.camera, { left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: 1, far: 600 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  return {
    track, heights, road, water, tiles,
    buildMs: performance.now() - t0,
    followSun(target) {
      sun.target.position.copy(target);
      sun.position.copy(target).add(SUN_OFFSET);
    },
    setShadows(size, trees) {
      sun.castShadow = size > 0;
      if (size > 0 && sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        sun.shadow.map?.dispose();
        sun.shadow.map = null; // made again at the new size
      }
      scene.traverse((o) => { if (o.name.startsWith('tree-')) o.castShadow = trees; });
    },
    setMeadow(visible) { meadow.visible = visible; },
    tick: (dt) => { shared.uTime.value += dt; },
  };
}
