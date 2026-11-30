// @vitest-environment jsdom
import { createScreens } from '../src/viewer/screens';

const setup = () => {
  document.body.innerHTML = '<div id="screens"></div>';
  const root = document.getElementById('screens')!, picked: string[] = [];
  const screens = createScreens(root, (action) => picked.push(action));
  const $ = (name: string) => root.querySelector<HTMLElement>(`[data-screen="${name}"]`)!;
  return { screens, picked, $ };
};

test('the title shows the chosen kart, and its buttons ask for keys', () => {
  const { screens, picked, $ } = setup();
  expect($('title').hidden).toBe(true);
  screens.title({ name: 'Helios Chariot', era: 'greek', index: 4, total: 12 });
  expect($('title').hidden).toBe(false);
  expect([$('kart').textContent, $('era').textContent, $('index').textContent]).toEqual(['Helios Chariot', 'Greek myth', '5 / 12']);
  for (const name of ['prev', 'next', 'race', 'online', 'garage', 'teams']) $(name).click();
  expect(picked).toEqual(['ArrowLeft', 'ArrowRight', 'Enter', 'KeyO', 'KeyG', 'KeyT']);
  screens.title(null); expect($('title').hidden).toBe(true);
});
test('the countdown shows one big word at a time', () => {
  const { screens, $ } = setup();
  screens.count('3'); expect([$('count').hidden, $('count').textContent]).toEqual([false, '3']);
  screens.count('GO'); expect($('count').textContent).toBe('GO');
  screens.count(null); expect($('count').hidden).toBe(true);
});
