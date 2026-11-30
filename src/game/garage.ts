import { partById, parseBuild, encodeBuild, STOCK, PARTS, type Build, type Slot } from '../karts/custom';
import { ROSTER } from '../karts/roster';

/** Coins for first place downward. */
export const REWARDS = [100, 80, 65, 50, 40, 30, 25, 20];
const MOST_COINS = 1_000_000;

type Save = { coins: number; owned: string[]; builds: Record<string, string> };
type Store = { get(): string | null; set(value: string): void };

/** A save from text, keeping only what makes sense; null if it is not a save at all. */
function read(text: string | null): Save | null {
  let raw: Partial<Save>;
  try { raw = JSON.parse(text ?? ''); } catch { return null; }
  if (!raw || typeof raw !== 'object' || typeof raw.coins !== 'number') return null;
  const owned = Array.isArray(raw.owned) ? PARTS.map((p) => p.id).filter((id) => raw.owned!.includes(id)) : [];
  const builds: Save['builds'] = {};
  for (const { id } of ROSTER) {
    const saved = (raw.builds as Record<string, unknown> | undefined)?.[id];
    if (typeof saved !== 'string') continue;
    const build = parseBuild(saved);
    for (const slot of Object.keys(build) as Slot[]) if (build[slot] !== 'stock' && !owned.includes(build[slot])) build[slot] = 'stock';
    builds[id] = encodeBuild(build);
  }
  return { coins: Math.min(MOST_COINS, Math.max(0, Math.floor(raw.coins) || 0)), owned, builds };
}

/** Coins, bought parts and each kart's build, saved as they change. */
export function createGarage(store: Store) {
  let save: Save = read(store.get()) ?? { coins: 0, owned: [], builds: {} };
  const keep = () => store.set(JSON.stringify(save));

  const garage = {
    coins: () => save.coins,
    owns: (id: string) => save.owned.includes(id),
    build: (body: string): Build => parseBuild(save.builds[body] ?? encodeBuild(STOCK)),
    /** Pays for finishing a race in `place` (1 is first). */
    reward(place: number): number {
      const coins = REWARDS[Math.min(REWARDS.length, Math.max(1, place)) - 1];
      save.coins = Math.min(MOST_COINS, save.coins + coins);
      keep();
      return coins;
    },
    /** Extra coins, as for a watched ad. */
    bonus(coins: number): void {
      if (!(coins > 0)) return;
      save.coins = Math.min(MOST_COINS, save.coins + Math.floor(coins));
      keep();
    },
    buy(id: string): boolean {
      const part = partById(id);
      if (!part || garage.owns(id) || save.coins < part.price) return false;
      save.coins -= part.price;
      save.owned.push(id);
      keep();
      return true;
    },
    fit(body: string, id: string): boolean {
      const part = partById(id);
      if (!part || !garage.owns(id)) return false;
      save.builds[body] = encodeBuild({ ...garage.build(body), [part.slot]: id });
      keep();
      return true;
    },
    unfit(body: string, slot: Slot): void {
      save.builds[body] = encodeBuild({ ...garage.build(body), [slot]: 'stock' });
      keep();
    },
    /** The whole garage as text to paste into another browser. */
    code: (): string => btoa(JSON.stringify(save)),
    load(code: string): boolean {
      let next: Save | null = null;
      try { next = read(atob(code.trim())); } catch { return false; }
      if (!next) return false;
      save = next;
      keep();
      return true;
    },
  };
  return garage;
}
export type Garage = ReturnType<typeof createGarage>;
