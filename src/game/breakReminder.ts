const AFTER = 10 * 60 * 1000;

/** A gentle "break's over" ten minutes after the first race of a sitting, for those who ask for it. */
export function createBreakReminder(memory: { get(): string | null; set(v: string): void }) {
  let on = memory.get() === 'yes', since: number | null = null, dismissed = false;
  return {
    enabled: () => on,
    enable(next: boolean): void { on = next; memory.set(next ? 'yes' : 'no'); },
    /** A race is under way at `time` (ms). */
    raced(time: number): void { if (on) since ??= time; },
    due: (time: number): boolean => on && !dismissed && since !== null && time - since >= AFTER,
    dismiss(): void { dismissed = true; },
  };
}
