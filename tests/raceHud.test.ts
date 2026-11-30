// @vitest-environment jsdom
import { createRaceHud } from '../src/viewer/raceHud';
import type { RaceView } from '../src/viewer/raceView';

const view: RaceView = { lap: 1, of: 3, time: '0:00.0', best: '–:––', speed: 0, dial: 0, blocks: 0, preview: 0, ready: false, item: null, team: null, place: '1st', field: 1, finish: null };
const setup = () => {
  document.body.innerHTML = '<div id="race" hidden></div>';
  const root = document.getElementById('race')!, hud = createRaceHud(root);
  const $ = (name: string) => root.querySelector<HTMLElement>(`[data-race="${name}"]`)!;
  return { root, hud, $ };
};

/** Each block's lit and faded reach, in percent. */
const fills = (blocks: HTMLElement) =>
  ([...blocks.children] as HTMLElement[]).map((b) => ['--on', '--soon'].map((v) => parseInt(b.style.getPropertyValue(v), 10)).join(' '));

test('shows the values', () => {
  const { hud, $ } = setup();
  hud.update({ ...view, lap: 2, time: '1:28.4', best: '1:04.8', speed: 187, dial: 0.93, blocks: 4 });
  expect([$('lap').textContent, $('time').textContent, $('best').textContent, $('speed').textContent]).toEqual(['2/3', '1:28.4', '1:04.8', '187']);
  expect($('blocks').children.length).toBe(5);
  expect(fills($('blocks'))).toEqual(['100 100', '100 100', '100 100', '100 100', '0 0']);
  expect($('arc').getAttribute('stroke-dasharray')).toBe('93 100');
});
test('an empty dial draws no arc', () => {
  const { hud, $ } = setup();
  hud.update(view); expect($('arc').getAttribute('visibility')).toBe('hidden');
  hud.update({ ...view, dial: 0.5 }); expect($('arc').getAttribute('visibility')).toBe('visible');
});
test('writes nothing when nothing changed', () => {
  const { root, hud } = setup();
  const finish = { laps: ['1:10.00', '1:04.80', '1:05.20'], total: '3:20.00', fastest: 1, place: '1st', teams: null, table: [{ name: 'Bolt Racer', time: '3:20.00', you: true }] };
  hud.update({ ...view, finish });
  const seen = new MutationObserver(() => {});
  seen.observe(root, { subtree: true, childList: true, characterData: true, attributes: true });
  hud.update({ ...view, finish: { ...finish, laps: [...finish.laps] } });
  expect(seen.takeRecords()).toEqual([]);
});
test('the finish card appears with the laps and goes away for a new race', () => {
  const { hud, $ } = setup();
  hud.update(view); expect($('finish').hidden).toBe(true);
  hud.update({ ...view, finish: { laps: ['1:10.00', '1:04.80', '1:05.20'], total: '3:20.00', fastest: 1, place: '2nd', teams: null, table: [
    { name: 'Neon Dart', time: '3:19.00', you: false }, { name: 'Bolt Racer', time: '3:20.00', you: true }] } });
  expect($('result').textContent).toBe('2nd');
  expect([...$('table').children].map((row) => [row.textContent, row.className])).toEqual([['1Neon Dart3:19.00', ''], ['2Bolt Racer3:20.00', 'you']]);
  expect($('finish').hidden).toBe(false);
  expect([...$('finish').querySelectorAll('[data-lap]')].map((e) => e.classList.contains('fastest'))).toEqual([false, true, false]);
  expect([...$('finish').querySelectorAll('[data-lap] b')].map((e) => e.textContent)).toEqual(['1:10.00', '1:04.80', '1:05.20']);
  expect($('total').textContent).toBe('3:20.00'); expect($('finish').textContent).toContain('Race again · Enter');
  hud.update(view); expect($('finish').hidden).toBe(true);
});
test('the note shows once, for five seconds', () => {
  vi.useFakeTimers();
  const { hud, $ } = setup();
  expect($('note').hidden).toBe(true); hud.showNote(); expect($('note').hidden).toBe(false);
  expect($('note').textContent).toBe('H for stats and keys');
  vi.advanceTimersByTime(5000); expect($('note').hidden).toBe(true);
  hud.showNote(); expect($('note').hidden).toBe(true); vi.useRealTimers();
});
test('show, scale and pulse', () => {
  const { root, hud, $ } = setup();
  hud.show(false); expect(root.hidden).toBe(true); hud.show(true); expect(root.hidden).toBe(false);
  hud.scale(0.8); expect(root.style.getPropertyValue('--s')).toBe('0.8');
  hud.pulseBest(); expect($('best').closest('.pulse')).not.toBeNull();
});
test('blocks fill partly, the faded stretch follows, and the label says Shift when there is boost', () => {
  const { hud, $ } = setup();
  hud.update({ ...view, blocks: 2.5, preview: 1.6, ready: true });
  expect(fills($('blocks'))).toEqual(['100 100', '100 100', '50 100', '0 100', '0 10']);
  expect($('label').textContent).toBe('SHIFT');
  hud.update({ ...view, blocks: 2.5, ready: true });
  expect(fills($('blocks'))).toEqual(['100 100', '100 100', '50 50', '0 0', '0 0']);
  hud.update(view); expect($('label').textContent).toBe('BOOST');
});
test('your place shows only when there is someone to race', () => {
  const { hud, $ } = setup();
  hud.update(view); expect($('place').hidden).toBe(true);
  hud.update({ ...view, place: '3rd', field: 8 }); expect([$('place').hidden, $('place').textContent]).toEqual([false, '3rd / 8']);
});
test('the finish card can be used by tapping', () => {
  document.body.innerHTML = '<div id="race"></div>';
  const root = document.getElementById('race')!, pressed: string[] = [];
  createRaceHud(root, (code) => pressed.push(code));
  root.querySelector<HTMLElement>('[data-race="again"]')!.click(); root.querySelector<HTMLElement>('[data-race="menu"]')!.click();
  expect(pressed).toEqual(['Enter', 'Backspace']);
});
test('the double-coins button shows only when offered', () => {
  document.body.innerHTML = '<div id="race"></div>';
  const root = document.getElementById('race')!, pressed: string[] = [];
  const hud = createRaceHud(root, (c) => pressed.push(c)), button = root.querySelector<HTMLElement>('[data-race="double"]')!;
  hud.earned(80); expect(button.hidden).toBe(true);
  hud.earned(80, true); expect([button.hidden, button.textContent]).toEqual([false, 'Watch an ad: double coins']);
  button.click(); expect(pressed).toEqual(['double']);
});
