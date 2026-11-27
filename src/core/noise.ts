export type Noise2D = (x: number, z: number) => number;

/** Integer hash of a lattice corner for a seed, mapped to [-1, 1]. No shared tables. */
function hash2(seed: number, ix: number, iz: number): number {
  let h = (seed ^ Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iz, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Smooth 2D value noise in [-1, 1] with lattice spacing 1. */
export function valueNoise2D(seed: number): Noise2D {
  const s = seed >>> 0;
  return (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = smootherstep(x - ix), fz = smootherstep(z - iz);
    const a = hash2(s, ix, iz), b = hash2(s, ix + 1, iz);
    const c = hash2(s, ix, iz + 1), d = hash2(s, ix + 1, iz + 1);
    const top = a + (b - a) * fx, bottom = c + (d - c) * fx;
    return top + (bottom - top) * fz;
  };
}

/** Fractal Brownian motion over a noise function, normalised to [-1, 1]. */
export function fbm2D(noise: Noise2D, x: number, z: number, octaves: number, lacunarity = 2, gain = 0.5): number {
  let sum = 0, amp = 1, freq = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    // offset each octave so lattice points do not line up
    sum += amp * noise(x * freq + o * 17.31, z * freq - o * 9.73);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}
