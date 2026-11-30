import { DataUtils, Scene, ShaderMaterial, type Fog, type InstancedMesh, type Mesh } from 'three';
import { TERRAIN_CENTER, TERRAIN_SIZE, WORLD_SEED } from '../src/config';
import { buildHeightField } from '../src/terrain/heightField';
import { buildRoadField } from '../src/terrain/roadField';
import { buildWater } from '../src/terrain/water';
import { OLYMPUS_POINTS } from '../src/track/olympus';
import { buildTrack } from '../src/track/trackModel';
import { bakeTerrainMap, MAP_SIZE, noiseTexture } from '../src/world/textures';
import { buildWorld } from '../src/world/world';

const track = buildTrack(OLYMPUS_POINTS), road = buildRoadField(track), heights = buildHeightField(road, WORLD_SEED, buildWater(WORLD_SEED));

test('the terrain map holds height, slope and road distance across the square', () => {
  const map = bakeTerrainMap(heights, road), data = map.image.data as unknown as Uint16Array;
  expect([map.image.width, map.image.height]).toEqual([MAP_SIZE, MAP_SIZE]);
  const cell = TERRAIN_SIZE / (MAP_SIZE - 1), minX = TERRAIN_CENTER.x - TERRAIN_SIZE / 2, minZ = TERRAIN_CENTER.z - TERRAIN_SIZE / 2;
  for (const [i, j] of [[0, 0], [100, 200], [200, 17], [MAP_SIZE - 1, MAP_SIZE - 1]]) {
    const k = (j * MAP_SIZE + i) * 4, x = minX + i * cell, z = minZ + j * cell;
    const read = (c: number) => DataUtils.fromHalfFloat(data[k + c]);
    expect(Math.abs(read(0) - heights.heightAt(x, z))).toBeLessThan(0.3);
    expect(Math.hypot(read(1), read(2))).toBeLessThanOrEqual(1);
    expect(Math.abs(read(3) - road.distance(x, z))).toBeLessThan(Math.max(1, road.distance(x, z) * 0.002));
  }
});
test('the noise is the same every time and uses its range', () => {
  const a = noiseTexture().image.data as Uint8Array, b = noiseTexture().image.data as Uint8Array;
  expect(a).toEqual(b);
  for (let channel = 0; channel < 4; channel++) {
    let low = 255, high = 0;
    for (let i = channel; i < a.length; i += 4) { low = Math.min(low, a[i]); high = Math.max(high, a[i]); }
    expect(high - low).toBeGreaterThan(120);
  }
});
test('the world has a sky, far haze, moving water and trees in many greens', () => {
  const scene = new Scene(), world = buildWorld(scene);
  expect(scene.getObjectByName('sky')).toBeDefined();
  expect((scene.fog as Fog).near).toBe(350); expect((scene.fog as Fog).far).toBe(2600);
  const water = scene.getObjectByName('water') as Mesh<never, ShaderMaterial>, sky = scene.getObjectByName('sky') as Mesh<never, ShaderMaterial>;
  const before = water.material.uniforms.uTime.value; world.tick(0.5);
  expect(water.material.uniforms.uTime.value).toBeCloseTo(before + 0.5, 9);
  expect(sky.material.uniforms.uTime.value).toBe(water.material.uniforms.uTime.value);
  const leaves = scene.getObjectByName('tree-leaves') as InstancedMesh;
  const shades = new Set<string>(), c = leaves.instanceColor!;
  for (let i = 0; i < c.count; i++) shades.add(`${c.getX(i).toFixed(3)},${c.getY(i).toFixed(3)}`);
  expect(shades.size).toBeGreaterThan(20);
  const tile = world.tiles.group.children[0] as Mesh;
  expect((tile.material as { name: string }).name).toBe('terrain');
});
