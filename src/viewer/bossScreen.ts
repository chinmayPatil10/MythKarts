import { isPlainKey } from './keys';

export const isBossKey = (e: Parameters<typeof isPlainKey>[0] & { code: string }): boolean =>
  isPlainKey(e) && (e.code === 'KeyB' || e.code === 'Backquote');

const TITLE = 'Quarterly figures';
const COLUMNS = ['Region', 'Q1', 'Q2', 'Q3', 'Q4', 'Total', 'Change'];
const REGIONS = ['North', 'South', 'East', 'West', 'Central', 'Coastal', 'Upland', 'Online', 'Partners', 'Direct', 'Renewals', 'Services', 'Other'];

/** A dull table of made-up numbers, the same every time. */
function sheet(): string {
  let seed = 17;
  const next = () => (seed = (seed * 16807) % 2147483647);
  const rows = REGIONS.map((region, r) => {
    const quarters = Array.from({ length: 4 }, () => 1200 + (next() % 8800));
    const total = quarters.reduce((a, b) => a + b);
    const cells = [region, ...quarters.map((q) => q.toLocaleString('en-GB')), total.toLocaleString('en-GB'), `${((next() % 140) / 10 - 5).toFixed(1)} %`];
    return `<tr><th>${r + 2}</th>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
  }).join('');
  return `<header>${TITLE} · Draft</header>
    <div class="bar">fx <span>=SUM(B2:E2)</span></div>
    <table><tr><th></th>${'ABCDEFG'.split('').map((l) => `<th>${l}</th>`).join('')}</tr>
    <tr><th>1</th>${COLUMNS.map((c) => `<td><b>${c}</b></td>`).join('')}</tr>${rows}</table>
    <small>click to return</small>`;
}

/** The boss key's cover. `changed` hears whether the game is now hidden. */
export function createBossScreen(root: HTMLElement, changed: (hidden: boolean) => void) {
  root.innerHTML = sheet();
  let title = document.title;
  const set = (up: boolean) => {
    if (up === !root.hidden) return;
    if (up) title = document.title;
    root.hidden = !up;
    document.title = up ? TITLE : title;
    changed(up);
  };
  root.addEventListener('click', () => set(false));
  return { up: () => !root.hidden, toggle: () => set(root.hidden) };
}
