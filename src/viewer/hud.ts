export type HudStats = {
  loadMs: number;
  fps: number;
  drawCalls: number;
  triangles: number;
  mode: 'title' | 'tour' | 'fly' | 'karts' | 'drive';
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
  private readonly root: HTMLElement;
  constructor(root: HTMLElement) {
    const get = (id: string) => root.querySelector<HTMLElement>(`[data-hud="${id}"]`)!;
    this.fields = { load: get('load'), fps: get('fps'), calls: get('calls'), tris: get('tris'), mode: get('mode'), lap: get('lap'), lapRow: get('lap-row'), karts: get('karts'), drive: get('drive'), quality: get('quality') };
    this.root = root;
  }
  /** Shows how much longer a frame takes with eight karts than with none. */
  showKartCost(ms: number): void {
    this.fields.karts.textContent = `Karts: ${ms < 0 ? '' : '+'}${ms.toFixed(1)} ms`;
    this.fields.karts.hidden = false;
    this.fields.karts.classList.toggle('over', ms > 3);
  }
  /** The picture quality step in use. */
  showQuality(step: number, q: { ratio: number; shadows: number }): void {
    this.fields.quality.textContent = `${step} · ${q.ratio}× · shadows ${q.shadows || 'off'}`;
  }
  /** Hidden or not; while driving it sits below the lap card. */
  place(shown: boolean, driving: boolean): void {
    if (this.root.hidden === shown) this.root.hidden = !shown;
    if (this.root.classList.contains('driving') !== driving) this.root.classList.toggle('driving', driving);
  }
  /** Speed and the tuning settings while driving. */
  showDrive(speed: number, s: { distance: number; height: number; hill: number }): void {
    this.fields.drive.textContent = `${Math.round(Math.abs(speed) * 3.6)} km/h · camera ${s.distance} m / ${s.height} m · hills ${s.hill}×`;
  }
  update(s: HudStats): void {
    const f = this.fields;
    f.load.textContent = `${Math.round(s.loadMs)} ms`;
    f.fps.textContent = String(Math.round(s.fps));
    f.calls.textContent = String(s.drawCalls);
    f.calls.classList.toggle('over', s.drawCalls > 150);
    f.tris.textContent = s.triangles >= 1000 ? `${Math.round(s.triangles / 1000)}k` : String(s.triangles);
    f.mode.textContent = { title: 'Title', tour: 'Tour (1)', fly: 'Fly (2)', karts: 'Karts (K)', drive: 'Drive (3)' }[s.mode];
    f.drive.hidden = s.mode !== 'drive';
    f.lapRow.hidden = s.mode !== 'tour';
    if (s.mode === 'tour' && s.lapSec !== undefined) f.lap.textContent = `Lap ${s.lap ?? 1} · ${formatLap(s.lapSec)}`;
  }
}
