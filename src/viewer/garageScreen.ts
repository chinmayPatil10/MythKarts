import type { Garage } from '../game/garage';
import { PARTS, SLOTS, statsFor, type Part, type Slot, type Stats } from '../karts/custom';
import { designById } from '../karts/roster';

const STAT_NAMES: Record<keyof Stats, string> = { speed: 'speed', accel: 'acceleration', grip: 'grip', boost: 'boost' };
/** The stat bars run from 85 % to 115 %. */
const LOW = 0.85, SPAN = 0.3;

const trade = (p: Part): string => (Object.keys(STAT_NAMES) as (keyof Stats)[])
  .filter((k) => p.stats[k]).map((k) => `${p.stats[k] > 0 ? '+' : '−'}${Math.abs(Math.round(p.stats[k] * 100))} % ${STAT_NAMES[k]}`).join(' · ');

const MARKUP = `
<div class="panel" data-garage="panel" hidden>
  <h2>Garage <span><span data-garage="coins">0</span> coins</span></h2>
  <div class="stats">${Object.entries(STAT_NAMES).map(([k, name]) => `<label>${name}<i><b data-garage="stat-${k}"></b></i></label>`).join('')}</div>
  <div class="tabs">${SLOTS.map((s) => `<button type="button" data-garage="tab-${s}">${s}</button>`).join('')}</div>
  <ul data-garage="parts"></ul>
  <p data-garage="message" role="status"></p>
  <details><summary>Move your garage to another browser</summary>
    <div class="row"><input data-garage="code" aria-label="Save code"><button type="button" data-garage="export">Show code</button><button type="button" data-garage="import">Load</button></div>
  </details>
  <button type="button" class="done" data-garage="close">Done · Backspace</button>
</div>`;

/** The garage panel for one kart body. */
export function createGarageScreen(root: HTMLElement, garage: Garage, on: { changed(): void; close(): void }) {
  root.innerHTML = MARKUP;
  const find = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-garage="${name}"]`)!;
  const panel = find('panel'), list = find('parts'), message = find('message'), code = find<HTMLInputElement>('code');
  let body: string | null = null, slot: Slot = 'wheels';

  const render = () => {
    if (!body) return;
    const build = garage.build(body), stats = statsFor(build), hovers = designById(body).era === 'future';
    find('coins').textContent = String(garage.coins());
    for (const key of Object.keys(STAT_NAMES) as (keyof Stats)[])
      find(`stat-${key}`).style.width = `${Math.round(((stats[key] - LOW) / SPAN) * 1000) / 10}%`;
    for (const s of SLOTS) find(`tab-${s}`).className = s === slot ? 'on' : '';
    if (slot === 'wheels' && hovers) {
      list.replaceChildren();
      message.textContent = 'This kart hovers: it has no wheels to change.';
      return;
    }
    const row = (name: string, detail: string, label: string, act: () => void) => {
      const item = document.createElement('li'), text = document.createElement('div'), button = document.createElement('button');
      text.appendChild(document.createElement('strong')).textContent = name;
      text.appendChild(document.createElement('small')).textContent = detail;
      button.type = 'button'; button.textContent = label; button.className = label === 'Fitted' ? 'on' : '';
      button.addEventListener('click', act);
      item.append(text, button);
      return item;
    };
    const done = (said = '') => { message.textContent = said; render(); on.changed(); };
    list.replaceChildren(
      row('Stock', 'the body’s own', build[slot] === 'stock' ? 'Fitted' : 'Fit', () => { garage.unfit(body!, slot); done(); }),
      ...PARTS.filter((p) => p.slot === slot).map((p) => row(p.name, trade(p),
        build[slot] === p.id ? 'Fitted' : garage.owns(p.id) ? 'Fit' : `Buy · ${p.price}`, () => {
          if (garage.owns(p.id)) { garage.fit(body!, p.id); done(); }
          else if (garage.buy(p.id)) done(`Bought ${p.name}.`);
          else message.textContent = `${p.name} costs ${p.price} coins. Finish races to earn more.`;
        })),
    );
  };

  for (const s of SLOTS) find(`tab-${s}`).addEventListener('click', () => { slot = s; message.textContent = ''; render(); });
  find('close').addEventListener('click', () => on.close());
  find('export').addEventListener('click', () => { code.value = garage.code(); code.select(); });
  find('import').addEventListener('click', () => {
    const loaded = garage.load(code.value);
    message.textContent = loaded ? 'Garage loaded.' : 'That is not a save code.';
    if (loaded) { render(); on.changed(); }
  });

  return {
    /** Shows the garage for this body, or hides it. */
    show(next: string | null): void {
      if (next === body) return;
      body = next;
      panel.hidden = !body;
      message.textContent = '';
      render();
    },
  };
}
