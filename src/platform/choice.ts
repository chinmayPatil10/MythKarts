const KEY = 'myth-karts-kart';

/** The kart last chosen, remembered in the browser where storage allows. */
export function createKartChoice(storage: () => Pick<Storage, 'getItem' | 'setItem'>) {
  return {
    get(): string | null {
      try { return storage().getItem(KEY); } catch { return null; }
    },
    set(id: string): void {
      try { storage().setItem(KEY, id); } catch { /* chosen for this page only */ }
    },
  };
}
