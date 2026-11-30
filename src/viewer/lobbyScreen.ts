import type { OnlineState } from '../game/online';
import { designById } from '../karts/roster';
import type { Settings } from '../net/room';

export type LobbyActions = { join(name: string, room: string): void; start(): void; configure(s: Settings): void; back(): void };

const CODE = /^[A-Za-z]{2,10}-\d{4}$/;
const PORT = 8787;

/** Where the race server is: `?server=` if given, otherwise port 8787 beside the page. */
export function serverAddress(at: { protocol: string; hostname: string; search: string }): string {
  const given = new URLSearchParams(at.search).get('server');
  if (given && /^wss?:\/\//.test(given)) return given;
  return `${at.protocol === 'https:' ? 'wss' : 'ws'}://${at.hostname || 'localhost'}:${PORT}`;
}

const MARKUP = `
<div class="panel" data-lobby="menu" hidden>
  <h2>Online</h2>
  <label>Your name <input data-lobby="name" maxlength="16" autocomplete="nickname"></label>
  <button type="button" class="main" data-lobby="quick">Quick play</button>
  <button type="button" data-lobby="create">Create lobby</button>
  <div class="row"><input data-lobby="code" placeholder="ZEUS-4821" maxlength="15" aria-label="Lobby code"><button type="button" data-lobby="join">Join</button></div>
  <p data-lobby="message" role="status"></p>
  <button type="button" class="quiet" data-lobby="close">Back</button>
</div>
<div class="panel wide" data-lobby="room" hidden>
  <h2 data-lobby="roomcode"></h2>
  <div class="row" data-lobby="invite"><input data-lobby="link" readonly aria-label="Link to this lobby"><button type="button" data-lobby="copy">Copy link</button></div>
  <ol data-lobby="players"></ol>
  <p data-lobby="wins"></p>
  <div data-lobby="hostbox">
    <div class="row"><label>Laps <select data-lobby="laps"><option>1</option><option>3</option><option>5</option></select></label>
    <label><input type="checkbox" data-lobby="bots"> Bots</label>
    <label><input type="checkbox" data-lobby="items"> Powers</label>
    <label><input type="checkbox" data-lobby="teams"> Teams</label></div>
    <button type="button" class="main" data-lobby="start">Start race</button>
  </div>
  <p data-lobby="waiting"></p>
  <button type="button" class="quiet" data-lobby="leave">Leave</button>
</div>`;

/** The online menu and the lobby. `saved` fills in the name and a code from a link. */
export function createLobbyScreen(root: HTMLElement, actions: LobbyActions, saved: { name: string; code: string }) {
  root.innerHTML = MARKUP;
  const find = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-lobby="${name}"]`)!;
  const menu = find('menu'), room = find('room'), message = find('message'), players = find('players');
  const name = find<HTMLInputElement>('name'), code = find<HTMLInputElement>('code'), link = find<HTMLInputElement>('link');
  const laps = find<HTMLSelectElement>('laps'), bots = find<HTMLInputElement>('bots');
  const items = find<HTMLInputElement>('items'), teams = find<HTMLInputElement>('teams');
  name.value = saved.name; code.value = saved.code;
  const on = (element: string, run: () => void) => find(element).addEventListener('click', run);
  on('quick', () => actions.join(name.value, 'quick'));
  on('create', () => actions.join(name.value, 'new'));
  on('join', () => {
    const wanted = code.value.trim();
    if (CODE.test(wanted)) actions.join(name.value, wanted);
    else message.textContent = 'A code looks like ZEUS-4821.';
  });
  on('start', () => actions.start());
  on('leave', () => actions.back());
  on('close', () => actions.back());
  on('copy', () => {
    link.select();
    void navigator.clipboard?.writeText(link.value).catch(() => { /* the link stays selected to copy by hand */ });
  });
  const configure = () => actions.configure({ laps: Number(laps.value) as Settings['laps'], bots: bots.checked, items: items.checked, teams: teams.checked });
  for (const box of [laps, bots, items, teams]) box.addEventListener('change', configure);

  let shown = '';
  return {
    show(state: OnlineState): void {
      const key = JSON.stringify(state);
      if (key === shown) return;
      shown = key;
      menu.hidden = state.screen !== 'menu';
      room.hidden = state.screen !== 'lobby';
      if (state.screen === 'menu') message.textContent = state.message;
      const lobby = state.lobby;
      if (state.screen !== 'lobby' || !lobby) return;
      find('roomcode').textContent = lobby.public ? 'Quick play' : state.code;
      find('invite').hidden = lobby.public;
      link.value = `${location.origin}${location.pathname}?room=${state.code}`;
      players.replaceChildren(...[...lobby.players].sort((a, b) => b.score - a.score).map((p) => {
        const row = document.createElement('li');
        row.className = p.id === state.me ? 'you' : '';
        for (const text of [p.name, designById(p.kart).name, `${p.score} pts`]) row.appendChild(document.createElement('span')).textContent = text;
        return row;
      }));
      find('hostbox').hidden = !state.isHost || lobby.public;
      laps.value = String(lobby.settings.laps); bots.checked = lobby.settings.bots;
      items.checked = lobby.settings.items; teams.checked = lobby.settings.teams;
      const [gods, titans] = lobby.wins ?? [0, 0];
      find('wins').textContent = lobby.settings.teams || gods || titans ? `Gods ${gods} – ${titans} Titans` : '';
      find('waiting').hidden = state.isHost && !lobby.public;
      find('waiting').textContent = lobby.public ? 'The race starts in a few seconds.' : 'Waiting for the host to start.';
    },
  };
}
