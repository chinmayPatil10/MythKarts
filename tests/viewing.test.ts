import { PerspectiveCamera } from 'three';
import { isPlainKey, viewKey } from '../src/viewer/keys';
import { createViewMemory } from '../src/viewer/viewMemory';

const key = (extra: Partial<KeyboardEvent> = {}) => ({ metaKey: false, ctrlKey: false, altKey: false, repeat: false, ...extra });

test('shortcuts and held keys are not plain key presses', () => {
  expect(isPlainKey(key())).toBe(true);
  for (const held of ['metaKey', 'ctrlKey', 'altKey', 'repeat'] as const) expect(isPlainKey(key({ [held]: true }))).toBe(false);
});
test('the view left for the karts comes back with its camera pose', () => {
  const memory = createViewMemory(), camera = new PerspectiveCamera();
  camera.position.set(10, 20, 30); camera.rotation.set(0.1, 0.2, 0);
  const rotation = camera.quaternion.clone();
  memory.save('fly', camera, 1234);
  camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
  expect(memory.restore(camera)).toEqual({ mode: 'fly', tourStart: 1234 });
  expect(camera.position.toArray()).toEqual([10, 20, 30]); expect(camera.quaternion.angleTo(rotation)).toBeCloseTo(0, 6);
});
test('1 and 2 pick a view only as plain presses, so Cmd+1 and Cmd+2 stay browser shortcuts', () => {
  expect(viewKey({ ...key(), code: 'Digit1' })).toBe('tour'); expect(viewKey({ ...key(), code: 'Digit2' })).toBe('fly');
  expect(viewKey({ ...key({ metaKey: true }), code: 'Digit2' })).toBeNull(); expect(viewKey({ ...key({ ctrlKey: true }), code: 'Digit1' })).toBeNull();
  expect(viewKey({ ...key(), code: 'Digit3' })).toBeNull();
});
