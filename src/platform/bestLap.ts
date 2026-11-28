/** The number goes up when the driving rules change enough that old laps do not compare. */
const KEY = 'myth-karts-best-lap-2';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The fastest lap, saved in the browser. Where storage fails it lasts as long as the page. */
export function createBestLap(storage: () => Store) {
  const read = (): number | null => {
    try {
      const saved = Number(storage().getItem(KEY));
      return Number.isFinite(saved) && saved > 0 ? saved : null;
    } catch { return null; }
  };
  let best = read();
  return {
    get: (): number | null => best,
    /** Takes a completed lap; true if it is a new best. */
    offer(sec: number): boolean {
      // another tab may have saved a faster lap since this page read it
      const saved = read();
      if (saved !== null && (best === null || saved < best)) best = saved;
      if (best !== null && sec >= best) return false;
      best = sec;
      try { storage().setItem(KEY, String(sec)); } catch { /* kept for this page only */ }
      return true;
    },
  };
}
