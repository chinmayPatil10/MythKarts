import { BufferGeometry, Group, Material, Mesh, Vector3 } from 'three';
import { TERRAIN_CENTER, TERRAIN_SIZE, TILE_SIZE } from '../config';
import type { HeightField } from './heightField';
import type { RoadField } from './roadField';
import { buildTileGeometry, pickSegments } from './tileGeometry';

type Tile = { mesh: Mesh; originX: number; originZ: number; segments: number; cache: Map<number, BufferGeometry> };

/** 8×8 grid of terrain tiles; each picks its detail level from its distance to the camera. */
export class TerrainTiles {
  readonly group = new Group();
  private readonly tiles: Tile[] = [];

  constructor(private readonly h: HeightField, private readonly road: RoadField, material: Material) {
    const perSide = Math.round(TERRAIN_SIZE / TILE_SIZE);
    const minX = TERRAIN_CENTER.x - TERRAIN_SIZE / 2, minZ = TERRAIN_CENTER.z - TERRAIN_SIZE / 2;
    for (let j = 0; j < perSide; j++) {
      for (let i = 0; i < perSide; i++) {
        const originX = minX + i * TILE_SIZE, originZ = minZ + j * TILE_SIZE;
        const segments = 16;
        const geometry = buildTileGeometry(h, road, originX, originZ, TILE_SIZE, segments);
        const mesh = new Mesh(geometry, material);
        mesh.receiveShadow = true;
        const half = TILE_SIZE / 2;
        mesh.userData.center = new Vector3(originX + half, h.heightAt(originX + half, originZ + half), originZ + half);
        mesh.name = `terrain-${i}-${j}`;
        this.tiles.push({ mesh, originX, originZ, segments, cache: new Map([[segments, geometry]]) });
        this.group.add(mesh);
      }
    }
  }

  /** Re-picks each tile's detail level; rebuilds only tiles whose segment count changed. */
  update(camera: Vector3): void {
    for (const t of this.tiles) {
      const want = pickSegments(this.distanceTo(t, camera));
      if (want === t.segments) continue;
      let g = t.cache.get(want);
      if (!g) {
        g = buildTileGeometry(this.h, this.road, t.originX, t.originZ, TILE_SIZE, want);
        t.cache.set(want, g);
      }
      t.mesh.geometry = g;
      t.segments = want;
    }
  }

  /** Distance from the camera to the closest point of the tile's footprint (height ignored). */
  private distanceTo(t: Tile, cam: Vector3): number {
    const dx = Math.max(t.originX - cam.x, 0, cam.x - (t.originX + TILE_SIZE));
    const dz = Math.max(t.originZ - cam.z, 0, cam.z - (t.originZ + TILE_SIZE));
    return Math.hypot(dx, dz);
  }
}
