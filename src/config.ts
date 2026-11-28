/** Every constant from the plan's Global Constraints. Units are metres; +Y is up. */
export const WORLD_SEED = 1337;
export const ROAD_HALF_WIDTH = 9;
export const CURB_WIDTH = 1.6;
export const MAX_GRADE = 0.12;
/** Tuned average race speed (m/s); the tour camera travels at this speed. */
export const TOUR_SPEED = 38;
/** Owner-tuned chase camera distance (m). */
export const CAMERA_DISTANCE = 14;
export const MAX_PIXEL_RATIO = 1.5;
export const SHADOW_MAP_SIZE = 2048;

export const PALETTE = {
  sky: 0x8fd3ff,
  grass: 0x7bd35a,
  grassDark: 0x6cc551,
  track: 0x5e6382,
  orange: 0xff6b35,
  sun: 0xffd23f,
  ink: 0x1d2b53,
  rock: 0xb8b2a7,
  snow: 0xffffff,
  dirt: 0xd9b77a,
  fog: 0xbfe6ff,
  water: 0x3fb8e8,
} as const;

export const TERRAIN_SIZE = 2048;
export const TILE_SIZE = 256;
export const TERRAIN_CENTER = { x: 64, z: 320 } as const;

/** One water level for the lake, river and pond (the road at the river crossing is about 0 m). */
export const WATER_LEVEL = -4;

/** Karts drawn in full detail: the player's, plus this many others within this range of the camera. */
export const CLOSE_KART_RANGE = 24;
export const CLOSE_KART_OTHERS = 2;
