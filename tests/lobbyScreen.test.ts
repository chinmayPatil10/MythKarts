// @vitest-environment jsdom
import type { OnlineState } from '../src/game/online';
import { createLobbyScreen, serverAddress } from '../src/viewer/lobbyScreen';

const off: OnlineState = { screen: 'off', message: '', lobby: null, code: '', me: 0, isHost: false };
const setup = () => {
  document.body.innerHTML = '<div id="lobby"></div>';
  const calls: unknown[] = [];
  const screen = createLobbyScreen(document.getElementById('lobby')!, {
    join: (name, room) => calls.push(['join', name, room]), start: () => calls.push('start'),
    configure: (s) => calls.push(s), back: () => calls.push('back'),
  }, { name: 'Ana', code: '' });
  const $ = <T extends HTMLElement = HTMLElement>(n: string) => document.querySelector<T>(`[data-lobby="${n}"]`)!;
  return { screen, calls, $ };
};
const lobby: OnlineState = {
  screen: 'lobby', message: '', code: 'ZEUS-4821', me: 1, isHost: true,
  lobby: { host: 1, phase: 'lobby', public: false, settings: { laps: 3, bots: true, items: true, teams: false }, wins: [0, 0], players: [{ id: 1, name: '<b>Ana</b>', kart: 'bolt', score: 10 }, { id: 2, name: 'Ben', kart: 'pod', score: 18 }] },
};

test('the menu joins quick play, a new lobby or a typed code with the typed name', () => {
  const { screen, calls, $ } = setup();
  screen.show(off); expect($('menu').hidden).toBe(true);
  screen.show({ ...off, screen: 'menu' }); expect($('menu').hidden).toBe(false);
  $<HTMLInputElement>('name').value = 'Zed';
  $('quick').click(); $('create').click(); $<HTMLInputElement>('code').value = ' zeus-4821 '; $('join').click();
  expect(calls).toEqual([['join', 'Zed', 'quick'], ['join', 'Zed', 'new'], ['join', 'Zed', 'zeus-4821']]);
});
test('a code that cannot be right is not sent', () => {
  const { screen, calls, $ } = setup(); screen.show({ ...off, screen: 'menu' });
  $<HTMLInputElement>('code').value = 'hello'; $('join').click();
  expect(calls).toEqual([]); expect($('message').textContent).toContain('ZEUS-4821');
});
test('the lobby lists players by score, as plain text, with host controls for the host only', () => {
  const { screen, calls, $ } = setup(); screen.show(lobby);
  expect($('roomcode').textContent).toBe('ZEUS-4821');
  const rows = [...$('players').children].map((li) => li.textContent);
  expect(rows[0]).toContain('Ben'); expect(rows[1]).toContain('<b>Ana</b>'); expect($('players').querySelector('b b')).toBeNull();
  expect($('hostbox').hidden).toBe(false);
  $<HTMLSelectElement>('laps').value = '5'; $('laps').dispatchEvent(new Event('change'));
  $('start').click(); $('leave').click();
  expect(calls).toEqual([{ laps: 5, bots: true, items: true, teams: false }, 'start', 'back']);
  screen.show({ ...lobby, isHost: false }); expect($('hostbox').hidden).toBe(true); expect($('waiting').hidden).toBe(false);
});
test('the link names the room, and the server address follows the page', () => {
  const { screen, $ } = setup(); screen.show(lobby);
  expect($<HTMLInputElement>('link').value).toContain('?room=ZEUS-4821');
  expect(serverAddress({ protocol: 'http:', hostname: 'localhost', search: '' })).toBe('ws://localhost:8787');
  expect(serverAddress({ protocol: 'https:', hostname: 'play.example', search: '' })).toBe('wss://play.example:8787');
  expect(serverAddress({ protocol: 'https:', hostname: 'x', search: '?server=wss://race.example' })).toBe('wss://race.example');
});
