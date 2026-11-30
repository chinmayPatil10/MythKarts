const LEFT = [['ArrowLeft', '◀', 'Steer left'], ['ArrowRight', '▶', 'Steer right']];
const RIGHT = [['KeyE', 'Power', 'Use power'], ['ShiftLeft', 'Boost', 'Boost'], ['Space', 'Drift', 'Drift'], ['ArrowDown', '▼', 'Brake'], ['ArrowUp', '▲', 'Gas']];

const side = (name: string, buttons: string[][]) =>
  `<div class="${name}">${buttons.map(([code, text, label]) => `<button type="button" data-key="${code}" aria-label="${label}">${text}</button>`).join('')}</div>`;

/** On-screen buttons that press the driving keys. */
export function createTouchControls(root: HTMLElement, keys: { down(code: string): void; up(code: string): void }) {
  root.innerHTML = side('left', LEFT) + side('right', RIGHT);
  root.hidden = true;
  const held = new Set<string>();
  const release = (code: string) => { if (held.delete(code)) keys.up(code); };
  for (const button of root.querySelectorAll<HTMLElement>('[data-key]')) {
    const code = button.dataset.key!;
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      // a finger that slides off still counts as leaving this button
      (e.target as Element).releasePointerCapture?.((e as PointerEvent).pointerId);
      held.add(code); keys.down(code);
    });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(end, () => release(code));
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  return {
    show(visible: boolean): void {
      if (root.hidden === !visible) return;
      root.hidden = !visible;
      if (!visible) for (const code of [...held]) release(code);
    },
  };
}
