import {
  Color, DirectionalLight, Fog, HemisphereLight, MeshStandardMaterial, Scene, Vector3,
} from 'three';
import { PALETTE, SHADOW_MAP_SIZE, WORLD_SEED } from '../config';
import { createProps } from '../scenery/props';
import { buildHeightField, type HeightField } from '../terrain/heightField';
import { buildRoadField, type RoadField } from '../terrain/roadField';
import { TerrainTiles } from '../terrain/terrainTiles';
import { OLYMPUS_POINTS } from '../track/olympus';
import { createRoadMeshes } from '../track/roadMesh';
import { buildTrack, type TrackModel } from '../track/trackModel';

export type World = {
  track: TrackModel;
  heights: HeightField;
  road: RoadField;
  tiles: TerrainTiles;
  /** Time to build every world mesh, in ms. */
  buildMs: number;
  /** Moves the shadow-casting sun so its shadow box covers `target`. */
  followSun(target: Vector3): void;
};

const SUN_OFFSET = new Vector3(120, 180, 60);
const SHADOW_HALF = 90;

export function buildWorld(scene: Scene): World {
  const t0 = performance.now();
  scene.background = new Color(PALETTE.sky);
  scene.fog = new Fog(PALETTE.fog, 300, 1800);

  const track = buildTrack(OLYMPUS_POINTS);
  const road = buildRoadField(track);
  const heights = buildHeightField(road, WORLD_SEED);

  const terrainMat = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
  const tiles = new TerrainTiles(heights, road, terrainMat);
  scene.add(tiles.group, createRoadMeshes(track), createProps(track, heights, road, WORLD_SEED));

  scene.add(new HemisphereLight(0xe8f6ff, 0x5fa34a, 1.4));
  const sun = new DirectionalLight(0xfff4da, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  Object.assign(sun.shadow.camera, { left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: 1, far: 600 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  return {
    track, heights, road, tiles,
    buildMs: performance.now() - t0,
    followSun(target) {
      sun.target.position.copy(target);
      sun.position.copy(target).add(SUN_OFFSET);
    },
  };
}
