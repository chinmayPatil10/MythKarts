import type { Era } from '../karts/roster';

const ERAS: Record<Era, string> = { greek: 'Greek myth', toy: 'Toy classic', future: 'Future' };

export type TitleView = { name: string; era: Era; index: number; total: number; teams?: boolean; reminder?: boolean };

const MARKUP = `
<div class="title" data-screen="title" hidden>
  <h1>Myth <span>Karts</span></h1>
  <div class="picker">
    <button type="button" data-screen="prev" aria-label="Previous kart">◀</button>
    <div class="card"><small data-screen="era"></small><b data-screen="kart"></b><small data-screen="index"></small></div>
    <button type="button" data-screen="next" aria-label="Next kart">▶</button>
  </div>
  <button type="button" class="race" data-screen="race">Race · Enter</button>
  <div class="more"><button type="button" class="online" data-screen="online">Race friends · O</button><button type="button" class="online" data-screen="garage">Garage · G</button><button type="button" class="online" data-screen="teams">Teams off · T</button></div>
  <label class="reminder"><input type="checkbox" data-screen="reminder"> Remind me after ten minutes · B hides the game</label>
  <p>↑ gas · ↓ brake · ← → steer · Space drift · Shift boost · E power · R back to road</p>
</div>
<div class="count" data-screen="count" hidden></div>`;

/** The title screen and the countdown. Buttons report the key they stand for. */
export function createScreens(root: HTMLElement, press: (code: string) => void) {
  root.innerHTML = MARKUP;
  const find = (name: string) => root.querySelector<HTMLElement>(`[data-screen="${name}"]`)!;
  const title = find('title'), kart = find('kart'), era = find('era'), index = find('index'), count = find('count');
  for (const [name, code] of [['prev', 'ArrowLeft'], ['next', 'ArrowRight'], ['race', 'Enter'], ['online', 'KeyO'], ['garage', 'KeyG'], ['teams', 'KeyT']] as const) {
    find(name).addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement).blur(); // so Enter and Space stay with the game
      press(code);
    });
  }
  const reminder = find('reminder') as HTMLInputElement;
  reminder.addEventListener('change', () => { reminder.blur(); press(reminder.checked ? 'reminder-on' : 'reminder-off'); });
  const write = (element: HTMLElement, text: string) => { if (element.textContent !== text) element.textContent = text; };

  return {
    /** Shows the title with this kart, or hides it. */
    title(view: TitleView | null): void {
      if (title.hidden === !!view) title.hidden = !view;
      if (!view) return;
      write(find('teams'), `Teams ${view.teams ? 'on' : 'off'} · T`);
      if (reminder.checked !== !!view.reminder) reminder.checked = !!view.reminder;
      write(kart, view.name); write(era, ERAS[view.era]); write(index, `${view.index + 1} / ${view.total}`);
    },
    count(word: string | null): void {
      if (count.hidden === (word !== null)) count.hidden = word === null;
      if (word !== null) write(count, word);
    },
  };
}
