// @vitest-environment jsdom
import { createGarage } from '../src/game/garage';
import { createGarageScreen } from '../src/viewer/garageScreen';

const setup = () => {
  document.body.innerHTML = '<div id="garage"></div>';
  let saved: string | null = null, changes = 0, closed = 0;
  const garage = createGarage({ get: () => saved, set: (v) => { saved = v; } });
  const screen = createGarageScreen(document.getElementById('garage')!, garage, { changed: () => changes++, close: () => closed++ });
  const $ = <T extends HTMLElement = HTMLElement>(n: string) => document.querySelector<T>(`[data-garage="${n}"]`)!;
  const rows = () => [...$('parts').querySelectorAll<HTMLElement>('li')];
  const button = (name: string) => rows().find((r) => r.textContent!.includes(name))!.querySelector('button')!;
  return { garage, screen, $, rows, button, counts: () => [changes, closed] };
};

test('hidden until a kart is shown; lists the stock part and the slot’s parts with prices', () => {
  const s = setup(); expect(s.$('panel').hidden).toBe(true);
  s.screen.show('bolt'); expect(s.$('panel').hidden).toBe(false);
  expect(s.rows().length).toBe(5); expect(s.rows()[0].textContent).toContain('Stock'); expect(s.button('Stock').textContent).toBe('Fitted');
  expect(s.button('Racing slicks').textContent).toBe('Buy · 150'); expect(s.rows()[1].textContent).toContain('+2 % speed');
  s.screen.show(null); expect(s.$('panel').hidden).toBe(true);
});
test('buying and fitting changes the button, the coins and the stat bars', () => {
  const s = setup(); s.garage.reward(1); s.garage.reward(1); s.screen.show('bolt');
  const grip = () => parseFloat(s.$('stat-grip').style.width);
  const before = grip();
  s.button('Racing slicks').click(); expect(s.$('coins').textContent).toBe('50'); expect(s.button('Racing slicks').textContent).toBe('Fit');
  s.button('Racing slicks').click(); expect(s.button('Racing slicks').textContent).toBe('Fitted'); expect(grip()).toBeLessThan(before);
  s.button('Stock').click(); expect(grip()).toBe(before); expect(s.counts()[0]).toBe(3);
});
test('too few coins buys nothing and says so', () => {
  const s = setup(); s.screen.show('bolt'); s.button('Drag wheels').click();
  expect(s.$('message').textContent).toContain('250'); expect(s.garage.owns('drag')).toBe(false);
});
test('tabs switch slots; a hovering kart has no wheels to change', () => {
  const s = setup(); s.screen.show('bolt'); s.$('tab-engine').click(); expect(s.rows()[1].textContent).toContain('Twin pipes');
  s.$('tab-wheels').click(); s.screen.show('pod'); expect(s.rows().length).toBe(0); expect(s.$('message').textContent).toContain('hovers');
});
test('the save code can be read out and loaded', () => {
  const s = setup(); s.garage.reward(1); s.screen.show('bolt');
  s.$('export').click(); const code = s.$<HTMLInputElement>('code').value; expect(code.length).toBeGreaterThan(10);
  s.$<HTMLInputElement>('code').value = 'junk'; s.$('import').click(); expect(s.$('message').textContent).toContain('not a save code');
  s.$<HTMLInputElement>('code').value = code; s.$('import').click(); expect(s.$('message').textContent).toContain('loaded');
  s.$('close').click(); expect(s.counts()[1]).toBe(1);
});
