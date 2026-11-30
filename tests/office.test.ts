// @vitest-environment jsdom
import { createBreakReminder } from '../src/game/breakReminder';
import { createBossScreen, isBossKey } from '../src/viewer/bossScreen';
import { createTouchControls } from '../src/viewer/touch';

const key = (code: string, over = {}) => ({ code, metaKey: false, ctrlKey: false, altKey: false, repeat: false, ...over });

test('B or backtick is the boss key, as a plain press only', () => {
  expect([isBossKey(key('KeyB')), isBossKey(key('Backquote')), isBossKey(key('Escape'))]).toEqual([true, true, false]);
  for (const over of [{ metaKey: true }, { ctrlKey: true }, { repeat: true }]) expect(isBossKey(key('KeyB', over))).toBe(false);
});
test('the boss screen covers the page, renames the tab, and a click brings the game back', () => {
  document.body.innerHTML = '<div id="boss" hidden></div>'; document.title = 'Myth Karts';
  const root = document.getElementById('boss')!, changes: boolean[] = [];
  const boss = createBossScreen(root, (hidden) => changes.push(hidden));
  boss.toggle();
  expect([root.hidden, boss.up(), document.title]).toEqual([false, true, 'Quarterly figures']);
  expect(root.querySelectorAll('td').length).toBeGreaterThan(60); expect(root.textContent).not.toMatch(/excel|google|microsoft/i);
  expect(root.textContent!.toLowerCase()).toContain('click to return');
  root.click(); expect([root.hidden, boss.up(), document.title]).toEqual([true, false, 'Myth Karts']);
  expect(changes).toEqual([true, false]);
});
test('the break reminder is off until asked for, comes once after ten minutes of a sitting, and can be dismissed', () => {
  let saved: string | null = null;
  const r = createBreakReminder({ get: () => saved, set: (v) => { saved = v; } });
  r.raced(0); expect(r.due(601_000)).toBe(false);
  r.enable(true); expect(saved).toBe('yes'); r.raced(1000); r.raced(300_000);
  expect(r.due(600_000)).toBe(false); expect(r.due(602_000)).toBe(true); expect(r.due(603_000)).toBe(true);
  r.dismiss(); expect(r.due(604_000)).toBe(false);
});
test('touch buttons press and release the driving keys', () => {
  document.body.innerHTML = '<div id="touch"></div>';
  const root = document.getElementById('touch')!, held = new Set<string>();
  const touch = createTouchControls(root, { down: (c) => held.add(c), up: (c) => held.delete(c) });
  expect(root.hidden).toBe(true); touch.show(true); expect(root.hidden).toBe(false);
  const button = (code: string) => root.querySelector<HTMLElement>(`[data-key="${code}"]`)!;
  for (const code of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'ShiftLeft', 'KeyE']) {
    button(code).dispatchEvent(new Event('pointerdown', { bubbles: true })); expect(held.has(code)).toBe(true);
    button(code).dispatchEvent(new Event('pointerup', { bubbles: true })); expect(held.has(code)).toBe(false);
  }
  for (const end of ['pointercancel', 'pointerleave']) {
    button('ArrowUp').dispatchEvent(new Event('pointerdown')); button('ArrowUp').dispatchEvent(new Event(end)); expect(held.size).toBe(0);
  }
  button('ArrowUp').dispatchEvent(new Event('pointerdown')); touch.show(false); expect(held.size).toBe(0);
});
