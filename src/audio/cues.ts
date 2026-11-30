import type { Cue } from './sound';

export type Moment = { count: string | null; power: string | undefined; hits: number; finished: boolean; screen: string };

/** The cues for what has just changed between two frames. */
export function cuesFor(before: Moment, now: Moment): Cue[] {
  const cues: Cue[] = [];
  if (now.count && now.count !== before.count) cues.push(now.count === 'GO' ? 'go' : 'count');
  if (now.power && !before.power) cues.push('item');
  if (before.power && !now.power) cues.push('use');
  if (now.hits > before.hits) cues.push('bump');
  if (now.finished && !before.finished) cues.push('finish');
  if (now.screen !== before.screen) cues.push('click');
  return cues;
}
