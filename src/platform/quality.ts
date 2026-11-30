/** Picture quality from best to cheapest: resolution (times the screen's own, at most), shadows and small plants. */
export const QUALITY = [
  { ratio: 1.5, shadows: 2048, trees: true, meadow: true },
  { ratio: 1.25, shadows: 2048, trees: true, meadow: true },
  { ratio: 1, shadows: 1024, trees: true, meadow: true },
  { ratio: 1, shadows: 1024, trees: false, meadow: false },
  { ratio: 0.8, shadows: 0, trees: false, meadow: false },
  { ratio: 0.65, shadows: 0, trees: false, meadow: false },
] as const;

const WARM_UP = 3000, WINDOW = 2000;
/** A frame this long is a stall or a hidden tab, not the machine's pace. */
const STALL = 1000;
/** Average frame times (ms) that call for a step down, and that allow a step up. */
const TOO_SLOW = 31, ROOM = 18;
const STEADY = 10_000, RETRY_AFTER = 60_000;

/** Watches frame times and picks a step of QUALITY. */
export function createQuality() {
  let step = 0, clock = 0, sum = 0, frames = 0, roomFor = 0;
  /** When each step last proved too slow. */
  const failed: number[] = [];

  return {
    step: () => step,
    /** Takes one frame's length; the new step when it changes, otherwise null. */
    frame(ms: number): number | null {
      if (ms >= STALL) return null;
      clock += ms;
      if (clock <= WARM_UP) return null;
      sum += ms; frames++;
      if (sum < WINDOW) return null;
      const average = sum / frames, span = sum;
      sum = 0; frames = 0;
      if (average > TOO_SLOW) {
        roomFor = 0;
        if (step === QUALITY.length - 1) return null;
        failed[step] = clock;
        return ++step;
      }
      roomFor = average <= ROOM ? roomFor + span : 0;
      if (roomFor < STEADY || step === 0 || clock - (failed[step - 1] ?? -Infinity) < RETRY_AFTER) return null;
      roomFor = 0;
      return --step;
    },
  };
}
