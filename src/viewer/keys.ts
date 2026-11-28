/** False for browser shortcuts (a modifier is held) and for the repeats of a held key. */
export const isPlainKey = (e: Pick<KeyboardEvent, 'metaKey' | 'ctrlKey' | 'altKey' | 'repeat'>): boolean =>
  !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat;
