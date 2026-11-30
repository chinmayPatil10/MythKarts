import { boltRacer } from './boltRacer';
import { aresBullChariot, heliosChariot, pegasusChariot, poseidonTide } from './chariots';
import { hoverPod, neonDart, orbitSaucer, twinJetSled } from './future';
import { cherryRoadster, monsterHopper, rocketDragster } from './toys';
import type { KartBuilder } from './types';

export type Era = 'greek' | 'toy' | 'future';
export type KartDesign = { id: string; name: string; era: Era; build: KartBuilder };

const design = (id: string, name: string, era: Era, build: KartBuilder): KartDesign => ({ id, name, era, build });

/** The twelve karts. The first is the one a new player drives. */
export const ROSTER: KartDesign[] = [
  design('bolt', 'Bolt Racer', 'toy', boltRacer),
  design('hopper', 'Monster Hopper', 'toy', monsterHopper),
  design('cherry', 'Cherry Roadster', 'toy', cherryRoadster),
  design('rocket', 'Rocket Dragster', 'toy', rocketDragster),
  design('helios', 'Helios Chariot', 'greek', heliosChariot),
  design('ares', 'Ares Bull Chariot', 'greek', aresBullChariot),
  design('pegasus', 'Pegasus Chariot', 'greek', pegasusChariot),
  design('poseidon', 'Poseidon Tide', 'greek', poseidonTide),
  design('pod', 'Hover Pod', 'future', hoverPod),
  design('dart', 'Neon Dart', 'future', neonDart),
  design('saucer', 'Orbit Saucer', 'future', orbitSaucer),
  design('sled', 'Twin Jet Sled', 'future', twinJetSled),
];

/** The roster entry with this id, or the first kart if there is none. */
export const designById = (id: string | null | undefined): KartDesign => ROSTER.find((d) => d.id === id) ?? ROSTER[0];
