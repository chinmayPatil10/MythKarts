// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { createGarage } from '../src/game/garage';
import { createGarageScreen } from '../src/viewer/garageScreen';
import { createLobbyScreen } from '../src/viewer/lobbyScreen';
import { createRaceHud } from '../src/viewer/raceHud';
import { createScreens } from '../src/viewer/screens';

/** The real page and its styles, with every overlay built into it. */
test('everything marked hidden on the real page is really not shown', () => {
  const html = readFileSync('index.html', 'utf8');
  document.head.innerHTML = `<style>${html.slice(html.indexOf('<style>') + 7, html.indexOf('</style>'))}</style>`;
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script'));
  const $ = (id: string) => document.getElementById(id)!;
  createRaceHud($('race')); $('race').hidden = false;
  createScreens($('screens'), () => {});
  createLobbyScreen($('lobby'), { join() {}, start() {}, configure() {}, back() {} }, { name: '', code: '' });
  createGarageScreen($('garage'), createGarage({ get: () => null, set() {} }), { changed() {}, close() {} });
  const hidden = [...document.querySelectorAll<HTMLElement>('[hidden]')];
  expect(hidden.length).toBeGreaterThan(8);
  const shown = hidden.filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.outerHTML.slice(0, 60));
  expect(shown).toEqual([]);
});
