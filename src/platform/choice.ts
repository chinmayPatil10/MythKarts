type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Something remembered in the browser where storage allows. */
export function createMemory(key: string, storage: () => Store) {
  return {
    get(): string | null {
      try { return storage().getItem(key); } catch { return null; }
    },
    set(value: string): void {
      try { storage().setItem(key, value); } catch { /* remembered for this page only */ }
    },
  };
}

/** The kart last chosen. */
export const createKartChoice = (storage: () => Store) => createMemory('myth-karts-kart', storage);
