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
