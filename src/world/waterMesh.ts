import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { PALETTE, TERRAIN_CENTER, TERRAIN_SIZE, WATER_LEVEL } from '../config';

const RIPPLE_TILE = 24; // metres per texture repeat
const DRIFT = 0.6; // m/s

function rippleTexture(): Texture | null {
  if (typeof document === 'undefined') return null; // headless (tests)
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#3FB8E8'; g.fillRect(0, 0, 128, 128);
  // fixed-seed white wavy dashes, wrapped so the tile repeats seamlessly
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const x = rnd() * 128, y = rnd() * 128, w = 12 + rnd() * 14;
    for (const [ox, oy] of [[0, 0], [-128, 0], [0, -128], [-128, -128]]) {
      g.beginPath(); g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + w / 2, y + oy - 4, x + ox + w, y + oy); g.stroke();
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(TERRAIN_SIZE / RIPPLE_TILE, TERRAIN_SIZE / RIPPLE_TILE);
  t.anisotropy = 4;
  return t;
}

/** One flat, slightly see-through water plane at WATER_LEVEL over the whole terrain square. */
export function createWaterSurface(): { mesh: Mesh; tick(dt: number): void } {
  const map = rippleTexture();
  const material = new MeshStandardMaterial({
    color: map ? 0xffffff : PALETTE.water, map, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.85,
  });
  const mesh = new Mesh(new PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE).rotateX(-Math.PI / 2), material);
  mesh.position.set(TERRAIN_CENTER.x, WATER_LEVEL, TERRAIN_CENTER.z);
  mesh.receiveShadow = true;
  mesh.name = 'water';
  mesh.renderOrder = 1; // after the opaque terrain
  return {
    mesh,
    tick(dt) {
      if (!map) return;
      map.offset.x = (map.offset.x + (dt * DRIFT) / RIPPLE_TILE) % 1;
      map.offset.y = (map.offset.y + (dt * DRIFT * 0.4) / RIPPLE_TILE) % 1;
    },
  };
}
