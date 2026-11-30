import { adjustSettings, createDriveKeys, DEFAULT_SETTINGS } from '../src/drive/input';

test('arrows and WASD drive', () => {
  for (const [code, want] of [['ArrowUp', 'throttle'], ['KeyW', 'throttle'], ['ArrowDown', 'brake'], ['KeyS', 'brake']] as const) {
    const k = createDriveKeys(); expect(k.down(code)).toBe(true); expect(k.read()[want]).toBe(true); k.up(code); expect(k.read()[want]).toBe(false);
  }
  const k = createDriveKeys(); k.down('KeyA'); expect(k.read().steer).toBe(1); k.up('KeyA'); k.down('ArrowRight'); expect(k.read().steer).toBe(-1);
  expect(k.down('KeyQ')).toBe(false);
});
test('left and right together steer straight', () => { const k = createDriveKeys(); k.down('KeyA'); k.down('ArrowRight'); expect(k.read().steer).toBe(0); });
test('losing focus releases every key', () => { const k = createDriveKeys(); k.down('KeyW'); k.down('KeyD'); k.clear(); expect(k.read()).toEqual({ throttle: false, brake: false, steer: 0, drift: false, boost: false, item: false }); });
test('settings step and stay in range', () => {
  let s = DEFAULT_SETTINGS; expect(s).toEqual({ distance: 14, height: 5.1, hill: 1 });
  expect(adjustSettings(s, 'KeyX').distance).toBe(15); expect(adjustSettings(s, 'KeyC').height).toBe(4.6); expect(adjustSettings(s, 'BracketRight').hill).toBe(1.25);
  for (let i = 0; i < 50; i++) s = adjustSettings(adjustSettings(adjustSettings(s, 'KeyZ'), 'KeyV'), 'BracketLeft');
  expect(s).toEqual({ distance: 6, height: 12, hill: 0 });
  expect(adjustSettings(s, 'KeyQ')).toEqual(s);
});
test('pressing or releasing Cmd releases the driving keys, whose keyup may never arrive', () => {
  for (const meta of ['MetaLeft', 'MetaRight']) {
    const k = createDriveKeys();
    k.down('KeyW'); expect(k.down(meta)).toBe(false); expect(k.read().throttle).toBe(false);
    k.down('KeyW'); k.up(meta); expect(k.read().throttle).toBe(false);
  }
});
test('Space drifts and either Shift boosts; losing focus releases them', () => {
  for (const [code, want, not] of [['Space', 'drift', 'boost'], ['ShiftLeft', 'boost', 'drift'], ['ShiftRight', 'boost', 'drift']] as const) {
    const k = createDriveKeys(); expect(k.down(code)).toBe(true);
    expect([k.read()[want], k.read()[not]]).toEqual([true, false]);
    k.clear(); expect(k.read()[want]).toBe(false);
  }
});
