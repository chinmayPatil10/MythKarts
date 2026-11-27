import { MAX_PIXEL_RATIO } from '../config';

/** Caps the device pixel ratio so 4K screens and built-in GPUs keep their frame rate. */
export function pickPixelRatio(devicePixelRatio: number): number {
  return Math.min(Math.max(devicePixelRatio || 1, 1), MAX_PIXEL_RATIO);
}

export const NO_WEBGL_MESSAGE =
  'Myth Karts needs WebGL, which this browser has turned off. Try Chrome, Edge or Firefox, or ask IT to enable hardware acceleration.';

/**
 * Tries to make the renderer. If that throws (no WebGL), writes a plain message
 * into `container` instead of leaving a blank screen, and returns false.
 */
export function mountOrExplain(container: HTMLElement, makeRenderer: () => unknown): boolean {
  try {
    makeRenderer();
    return true;
  } catch {
    const p = document.createElement('p');
    p.className = 'no-webgl';
    p.textContent = NO_WEBGL_MESSAGE;
    container.replaceChildren(p);
    return false;
  }
}
