/**
 * Average time of one draw in ms, after two untimed warm-up draws. `draw` must wait
 * for the GPU to finish, so the result is free of the screen's 60/30 FPS steps.
 */
export function frameCost(draw: () => void, frames: number, now: () => number = () => performance.now()): number {
  draw(); draw();
  const start = now();
  for (let i = 0; i < frames; i++) draw();
  return (now() - start) / frames;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b), mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/**
 * Times two set-ups in turn, swapping which goes first each round, and takes medians,
 * so that a change in machine load does not land in the difference.
 */
export function alternatingCost(without: () => number, withIt: () => number, rounds: number) {
  const a: number[] = [], b: number[] = [];
  for (let i = 0; i < rounds; i++) {
    if (i % 2 === 0) { a.push(without()); b.push(withIt()); } else { b.push(withIt()); a.push(without()); }
  }
  return { without: median(a), with: median(b), difference: median(b.map((v, i) => v - a[i])) };
}
