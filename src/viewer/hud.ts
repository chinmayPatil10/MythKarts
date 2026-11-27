export type HudStats = {
  loadMs: number;
  fps: number;
  drawCalls: number;
  triangles: number;
  mode: 'tour' | 'fly';
  lapSec?: number;
  lap?: number;
};

export function formatLap(sec: number): string {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}

/** Small stats panel: load time, FPS, draw calls, triangles, camera mode, lap timer in tour mode. */
export class Hud {
  private readonly fields: Record<string, HTMLElement>;
  constructor(root: HTMLElement) {
    const get = (id: string) => root.querySelector<HTMLElement>(`[data-hud="${id}"]`)!;
    this.fields = { load: get('load'), fps: get('fps'), calls: get('calls'), tris: get('tris'), mode: get('mode'), lap: get('lap'), lapRow: get('lap-row') };
  }
  update(s: HudStats): void {
    const f = this.fields;
    f.load.textContent = `${Math.round(s.loadMs)} ms`;
    f.fps.textContent = String(Math.round(s.fps));
    f.calls.textContent = String(s.drawCalls);
    f.calls.classList.toggle('over', s.drawCalls > 150);
    f.tris.textContent = s.triangles >= 1000 ? `${Math.round(s.triangles / 1000)}k` : String(s.triangles);
    f.mode.textContent = s.mode === 'tour' ? 'Tour (1)' : 'Fly (2)';
    f.lapRow.hidden = s.mode !== 'tour';
    if (s.mode === 'tour' && s.lapSec !== undefined) f.lap.textContent = `Lap ${s.lap ?? 1} · ${formatLap(s.lapSec)}`;
  }
}
