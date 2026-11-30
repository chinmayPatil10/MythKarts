import { WORLD_SEED } from '../config';
import { createGround } from '../drive/ground';
import { createLimits } from '../drive/limits';
import { buildHeightField } from '../terrain/heightField';
import { buildRoadField } from '../terrain/roadField';
import { buildWater } from '../terrain/water';
import { OLYMPUS_POINTS } from '../track/olympus';
import { buildTrack } from '../track/trackModel';

/** The parts of the world that driving needs, with nothing to draw: what the server builds. */
export function createRaceWorld() {
  const track = buildTrack(OLYMPUS_POINTS), water = buildWater(WORLD_SEED);
  const heights = buildHeightField(buildRoadField(track), WORLD_SEED, water);
  return { track, ground: createGround(track, heights, water), limits: createLimits(track, water) };
}
export type RaceWorld = ReturnType<typeof createRaceWorld>;
