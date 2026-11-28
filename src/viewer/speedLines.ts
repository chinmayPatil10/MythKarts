/** How strongly the speed lines show: from 36 m/s up, and clearly while boosting. */
export const speedLineOpacity = (speed: number, boosting: boolean): number =>
  boosting ? 0.55 : Math.min(1, Math.max(0, (speed - 36) / 45));
