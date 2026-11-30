/** Which screen the game is on, and the countdown. */
export type Flow = {
  screen: 'title' | 'countdown' | 'racing' | 'results';
  /** The chosen kart's number. */
  choice: number;
  /** Seconds left of the countdown. */
  count: number;
  /** Seconds GO stays up. */
  going: number;
};
/** What the game must do: set up a new race, start it, or go to the title. */
export type Command = 'restart' | 'go' | 'menu' | null;

const COUNTDOWN = 3, GO_SHOWN = 1;
const PREVIOUS = ['ArrowLeft', 'KeyA'], NEXT = ['ArrowRight', 'KeyD'], START = ['Enter', 'NumpadEnter', 'Space'];

export const initialFlow = (choice: number): Flow => ({ screen: 'title', choice, count: 0, going: 0 });

const begin = (f: Flow): { flow: Flow; command: Command } =>
  ({ flow: { ...f, screen: 'countdown', count: COUNTDOWN, going: 0 }, command: 'restart' });

/** A plain key press; `karts` is how many can be chosen. */
export function flowKey(f: Flow, code: string, karts: number): { flow: Flow; command: Command } {
  if (f.screen === 'title') {
    const step = NEXT.includes(code) ? 1 : PREVIOUS.includes(code) ? -1 : 0;
    if (step) return { flow: { ...f, choice: (f.choice + step + karts) % karts }, command: null };
    return START.includes(code) ? begin(f) : { flow: f, command: null };
  }
  if (code === 'Backspace') return { flow: initialFlow(f.choice), command: 'menu' };
  if (f.screen === 'results' && (code === 'Enter' || code === 'NumpadEnter')) return begin(f);
  return { flow: f, command: null };
}

/** Time passing while the race is on screen. */
export function flowTick(f: Flow, dt: number, finished: boolean): { flow: Flow; command: Command } {
  if (f.screen === 'countdown') {
    const count = f.count - dt;
    if (count > 1e-6) return { flow: { ...f, count }, command: null };
    return { flow: { ...f, screen: 'racing', count: 0, going: GO_SHOWN }, command: 'go' };
  }
  const going = Math.max(0, f.going - dt);
  const screen = f.screen === 'racing' && finished ? 'results' : f.screen;
  return { flow: { ...f, screen, going }, command: null };
}

/** The big word on screen: 3, 2, 1, GO, or none. */
export const countLabel = (f: Flow): string | null =>
  f.screen === 'countdown' ? String(Math.ceil(f.count - 1e-6)) : f.screen === 'racing' && f.going > 0 ? 'GO' : null;
