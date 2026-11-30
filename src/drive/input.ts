export type DriveInput = { throttle: boolean; brake: boolean; steer: -1 | 0 | 1; drift?: boolean; boost?: boolean; item?: boolean };

const CONTROLS: Record<string, 'up' | 'down' | 'left' | 'right' | 'drift' | 'boost' | 'item'> = {
  ShiftLeft: 'boost', ShiftRight: 'boost', Space: 'drift', KeyE: 'item',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};

/** Tracks which driving keys are held. */
export function createDriveKeys() {
  const held = new Set<string>();
  /** macOS does not deliver other keys' keyup while Cmd is held, so Cmd releases everything. */
  const releasedByCmd = (code: string) => {
    if (code !== 'MetaLeft' && code !== 'MetaRight') return false;
    held.clear();
    return true;
  };
  const has = (control: string) => [...held].some((code) => CONTROLS[code] === control);
  return {
    /** True if the key is a driving key. */
    down(code: string): boolean {
      if (releasedByCmd(code) || !(code in CONTROLS)) return false;
      held.add(code);
      return true;
    },
    up(code: string): void { if (!releasedByCmd(code)) held.delete(code); },
    clear(): void { held.clear(); },
    read(): DriveInput {
      return { throttle: has('up'), brake: has('down'), steer: (Number(has('left')) - Number(has('right'))) as DriveInput['steer'], drift: has('drift'), boost: has('boost'), item: has('item') };
    },
  };
}

export type DriveSettings = { distance: number; height: number; hill: number };
export const DEFAULT_SETTINGS: DriveSettings = { distance: 14, height: 5.1, hill: 1 };

const ADJUST: Record<string, [keyof DriveSettings, number]> = {
  KeyZ: ['distance', -1], KeyX: ['distance', 1], KeyC: ['height', -0.5], KeyV: ['height', 0.5], BracketLeft: ['hill', -0.25], BracketRight: ['hill', 0.25],
};
const RANGE: Record<keyof DriveSettings, [number, number]> = { distance: [6, 30], height: [2, 12], hill: [0, 3] };

/** The settings after a tuning key; unchanged for any other key. */
export function adjustSettings(s: DriveSettings, code: string): DriveSettings {
  const change = ADJUST[code];
  if (!change) return s;
  const [name, by] = change, [min, max] = RANGE[name];
  return { ...s, [name]: Math.min(max, Math.max(min, Math.round((s[name] + by) * 100) / 100)) };
}
