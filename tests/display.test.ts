// @vitest-environment jsdom
import { pickPixelRatio, mountOrExplain } from '../src/platform/display';

test('caps pixel ratio at 1.5', () => {
  expect(pickPixelRatio(1)).toBe(1);
  expect(pickPixelRatio(2)).toBe(1.5);
  expect(pickPixelRatio(3)).toBe(1.5);
});
test('explains when WebGL is unavailable', () => {
  const el = document.createElement('div');
  const ok = mountOrExplain(el, () => { throw new Error('no webgl'); });
  expect(ok).toBe(false);
  expect(el.textContent).toContain('needs WebGL');
});
test('mounts when the renderer can be made', () => {
  const el = document.createElement('div');
  expect(mountOrExplain(el, () => ({}))).toBe(true);
  expect(el.textContent).toBe('');
});
