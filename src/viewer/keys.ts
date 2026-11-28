import type { ViewMode } from './viewMemory';

/** False for browser shortcuts (a modifier is held) and for the repeats of a held key. */
export const isPlainKey = (e: Pick<KeyboardEvent, 'metaKey' | 'ctrlKey' | 'altKey' | 'repeat'>): boolean =>
  !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat;

/** The view picked by a plain press of 1 or 2; Cmd+1 and the like stay browser shortcuts. */
export function viewKey(e: Parameters<typeof isPlainKey>[0] & { code: string }): 'tour' | 'fly' | null {
  if (!isPlainKey(e)) return null;
  return e.code === 'Digit1' ? 'tour' : e.code === 'Digit2' ? 'fly' : null;
}

/** Enter races again and H shows the stats panel; plain presses only. */
export function raceKey(e: Parameters<typeof isPlainKey>[0] & { code: string }): 'again' | 'panel' | null {
  if (!isPlainKey(e)) return null;
  if (e.code === 'Enter' || e.code === 'NumpadEnter') return 'again';
  return e.code === 'KeyH' ? 'panel' : null;
}

/** The stats panel is always up except while driving, where it has to be asked for. */
export const panelShown = (mode: ViewMode, asked: boolean): boolean => mode !== 'drive' || asked;
