import { LAPS } from '../drive/race';
import { BLOCKS, type RaceView } from './raceView';

const NOTE_TIME = 5000;
/** The dial's arc: three quarters of a circle, open at the bottom. */
const ARC = 'M31.6 116.4A60 60 0 1 1 116.4 116.4';

const MARKUP = `
<div class="tl"><div class="lapcard"><i></i><i></i><small>LAP</small><b data-race="lap"><span>1</span><em>/${LAPS}</em></b></div><div class="placecard" data-race="place" hidden></div></div>
<div class="tc"><div class="timepill"><b data-race="time">0:00.0</b></div></div>
<div class="tr"><div class="bestcard"><small>BEST LAP</small><b data-race="best">–:––</b></div><div class="itemcard" data-race="item" hidden><b></b><kbd>E</kbd></div></div>
<div class="br">
  <div class="dial">
    <svg viewBox="0 0 148 148" aria-hidden="true"><path class="rail" d="${ARC}"/><path data-race="arc" d="${ARC}" pathLength="100" stroke-dasharray="0 100" visibility="hidden"/></svg>
    <b data-race="speed">0</b><small>km/h</small>
  </div>
  <div class="boostrow"><span data-race="label">BOOST</span><div data-race="blocks">${'<i></i>'.repeat(BLOCKS)}</div></div>
</div>
<div class="finish" data-race="finish" hidden>
  <h2><span data-race="result"></span> place</h2>
  <div class="columns"><div>
  <div data-race="laps"></div>
  <p class="sum"><span>Total</span><b data-race="total"></b></p>
  </div><ol data-race="table"></ol></div>
  <div class="teams" data-race="teams" hidden></div>
  <div class="earned" data-race="earned" hidden></div>
  <button type="button" class="double" data-race="double" hidden>Watch an ad: double coins</button>
  <div class="again"><button type="button" data-race="again">Race again · Enter</button><button type="button" data-race="menu">Menu · Backspace</button></div>
</div>
<div class="note" data-race="note" hidden>H for stats and keys</div>`;

/** The race screen's page elements. Only values that have changed are written. */
export function createRaceHud(root: HTMLElement, press: (code: string) => void = () => {}) {
  root.innerHTML = MARKUP;
  for (const [name, code] of [['again', 'Enter'], ['menu', 'Backspace'], ['double', 'double']]) {
    const button = root.querySelector<HTMLElement>(`[data-race="${name}"]`)!;
    button.addEventListener('click', () => { button.blur(); press(code); });
  }
  const find = (name: string) => root.querySelector<HTMLElement>(`[data-race="${name}"]`)!;
  const of = find('lap').querySelector('em')!, lap = find('lap').querySelector('span')!, time = find('time'), best = find('best'), speed = find('speed');
  const arc = find('arc'), blocks = [...find('blocks').children] as HTMLElement[], label = find('label');
  const finish = find('finish'), total = find('total'), note = find('note');
  const place = find('place'), result = find('result'), table = find('table');
  const rows = find('laps');
  let shown: Partial<RaceView> = {}, finishShown: string | undefined, noted = false;

  const changed = <K extends keyof RaceView>(view: RaceView, key: K) => view[key] !== shown[key];

  return {
    update(view: RaceView): void {
      if (changed(view, 'lap')) lap.textContent = String(view.lap);
      if (changed(view, 'of')) of.textContent = `/${view.of}`;
      if (changed(view, 'time')) time.textContent = view.time;
      if (changed(view, 'best')) best.textContent = view.best;
      if (changed(view, 'speed')) speed.textContent = String(view.speed);
      const percent = Math.round(view.dial * 100);
      if (percent !== Math.round((shown.dial ?? -1) * 100)) {
        arc.setAttribute('stroke-dasharray', `${percent} 100`);
        // a round line end would leave a dot on an empty dial
        arc.setAttribute('visibility', percent ? 'visible' : 'hidden');
      }
      if (changed(view, 'blocks') || changed(view, 'preview')) blocks.forEach((block, i) => {
        // how far along this block a fill reaching `end` blocks goes
        const reach = (end: number) => `${Math.round(Math.min(1, Math.max(0, end - i)) * 100)}%`;
        for (const [name, end] of [['--on', view.blocks], ['--soon', view.blocks + view.preview]] as const)
          if (block.style.getPropertyValue(name) !== reach(end)) block.style.setProperty(name, reach(end));
      });
      if (changed(view, 'ready')) label.textContent = view.ready ? 'SHIFT' : 'BOOST';
      if (changed(view, 'place') || changed(view, 'field') || changed(view, 'team')) {
        place.hidden = view.field < 2;
        place.textContent = `${view.place} / ${view.field}${view.team ? ` · ${view.team}` : ''}`;
      }
      if (changed(view, 'item')) {
        const card = find('item');
        card.hidden = !view.item;
        card.querySelector('b')!.textContent = view.item ?? '';
      }
      const finishNow = JSON.stringify(view.finish);
      if (finishNow !== finishShown) {
        finishShown = finishNow;
        finish.hidden = !view.finish;
        if (view.finish) {
          const { laps, fastest } = view.finish;
          rows.replaceChildren(...laps.map((time, i) => {
            const row = document.createElement('p');
            row.dataset.lap = String(i);
            row.className = i === fastest ? 'fastest' : '';
            row.appendChild(document.createElement('span')).textContent = `Lap ${i + 1}`;
            row.appendChild(document.createElement('b')).textContent = time;
            return row;
          }));
          total.textContent = view.finish.total;
          const teams = find('teams');
          teams.hidden = !view.finish.teams;
          teams.textContent = view.finish.teams ?? '';
          result.textContent = view.finish.place;
          table.replaceChildren(...view.finish.table.map((entry, i) => {
            const row = document.createElement('li');
            row.className = entry.you ? 'you' : '';
            for (const text of [String(i + 1), entry.name, entry.time]) row.appendChild(document.createElement('span')).textContent = text;
            return row;
          }));
        }
      }
      shown = view;
    },
    show(visible: boolean): void {
      if (root.hidden === visible) root.hidden = !visible;
    },
    /** Draws the eye to a new best lap. */
    pulseBest(): void {
      const card = best.parentElement!;
      card.classList.remove('pulse');
      void card.offsetWidth; // lets the animation start again
      card.classList.add('pulse');
    },
    /** The coins this race paid, or none. */
    earned(coins: number, canDouble = false): void {
      const line = find('earned'), text = coins ? `+${coins} coins` : '', offer = find('double');
      if (offer.hidden === canDouble) offer.hidden = !canDouble;
      if (line.textContent === text) return;
      line.textContent = text;
      line.hidden = !coins;
    },
    scale(s: number): void { root.style.setProperty('--s', String(s)); },
    /** Says where the stats panel went, the first time only. */
    showNote(): void {
      if (noted) return;
      noted = true;
      note.hidden = false;
      setTimeout(() => { note.hidden = true; }, NOTE_TIME);
    },
  };
}
