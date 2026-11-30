export type Cue = 'click' | 'count' | 'go' | 'item' | 'use' | 'bump' | 'finish';
export type SoundState = { driving: boolean; speed: number; drifting: boolean; boosting: boolean };

const VOLUME = 0.5, MUSIC_MENU = 0.16, MUSIC_RACE = 0.09;
const ENGINE_LEVEL = 0.07, DRIFT_LEVEL = 0.12, BOOST_LEVEL = 0.2;
/** Seconds between melody notes, and how far ahead they are scheduled. */
const BEAT = 0.2, AHEAD = 0.4;

/** A bouncy tune in C major as MIDI note numbers (0 rests), and its bass, one note each four beats. */
export const MELODY = [72, 76, 79, 76, 81, 79, 76, 0, 74, 77, 81, 77, 79, 77, 74, 0, 72, 76, 79, 84, 83, 79, 76, 0, 77, 76, 74, 71, 72, 0, 67, 0];
const BASS = [48, 48, 50, 50, 48, 48, 43, 48];

export const noteFrequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** The engine's pitch (Hz) for a speed in m/s. */
export const engineFrequency = (speed: number, boosting: boolean): number => (55 + Math.abs(speed) * 3.2) * (boosting ? 1.25 : 1);

/** Each cue as notes: [MIDI number, start (s), length (s), loudness]. */
const CUES: Record<Cue, [number, number, number, number][]> = {
  click: [[84, 0, 0.05, 0.15]],
  count: [[69, 0, 0.18, 0.3]],
  go: [[81, 0, 0.45, 0.35], [88, 0.05, 0.4, 0.2]],
  item: [[76, 0, 0.08, 0.25], [83, 0.07, 0.08, 0.25], [88, 0.14, 0.14, 0.25]],
  use: [[88, 0, 0.07, 0.25], [76, 0.06, 0.2, 0.25]],
  bump: [[40, 0, 0.14, 0.4]],
  finish: [[72, 0, 0.15, 0.3], [76, 0.14, 0.15, 0.3], [79, 0.28, 0.15, 0.3], [84, 0.42, 0.6, 0.35]],
};

type Nodes = {
  context: AudioContext; master: GainNode; music: GainNode;
  engine: OscillatorNode; engineLevel: GainNode; drift: GainNode; boost: GainNode;
};

/** All the game's sound, made by the browser's synthesiser. `memory` keeps the mute choice. */
export function createSound(make: () => AudioContext, memory: { get(): string | null; set(v: string): void }) {
  let nodes: Nodes | null = null, tried = false, muted = memory.get() === 'yes';
  let beat = 0, nextAt = 0;

  const build = (context: AudioContext): Nodes => {
    const gain = (level: number, into: AudioNode) => { const g = context.createGain(); g.gain.value = level; g.connect(into); return g; };
    const master = gain(muted ? 0 : VOLUME, context.destination);
    const music = gain(MUSIC_MENU, master);
    const engineLevel = gain(0, master);
    const muffle = context.createBiquadFilter();
    muffle.type = 'lowpass'; muffle.frequency.value = 900; muffle.connect(engineLevel);
    const engine = context.createOscillator();
    engine.type = 'sawtooth'; engine.frequency.value = engineFrequency(0, false); engine.connect(muffle); engine.start();
    // one loop of noise feeds the skid and the rush
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate), samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const hiss = (type: BiquadFilterType, frequency: number) => {
      const level = gain(0, master), filter = context.createBiquadFilter(), source = context.createBufferSource();
      filter.type = type; filter.frequency.value = frequency; filter.connect(level);
      source.buffer = buffer; source.loop = true; source.connect(filter); source.start();
      return level;
    };
    return { context, master, music, engine, engineLevel, drift: hiss('bandpass', 2200), boost: hiss('lowpass', 600) };
  };

  /** One short note into `out`, starting at `at`. */
  const note = (n: Nodes, out: AudioNode, midi: number, at: number, length: number, level: number, type: OscillatorType = 'triangle') => {
    const osc = n.context.createOscillator(), shape = n.context.createGain();
    osc.type = type; osc.frequency.value = noteFrequency(midi);
    shape.gain.setValueAtTime(level, at);
    shape.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(shape); shape.connect(out);
    osc.start(at); osc.stop(at + length);
  };

  return {
    muted: () => muted,
    /** Starts sound; call from a key press or click. */
    unlock(): void {
      if (!tried) {
        tried = true;
        try { nodes = build(make()); } catch (error) { console.warn('[myth-karts] no sound', error); }
      }
      void nodes?.context.resume();
    },
    /** Silence while the page is hidden: nobody wants an engine from a background tab. */
    hide(hidden: boolean): void {
      void (hidden ? nodes?.context.suspend() : nodes?.context.resume());
    },
    /** Mutes or unmutes; returns the new choice. */
    toggle(): boolean {
      muted = !muted;
      memory.set(muted ? 'yes' : 'no');
      if (nodes) nodes.master.gain.value = muted ? 0 : VOLUME;
      return muted;
    },
    /** Call every frame. */
    update(state: SoundState): void {
      if (!nodes) return;
      const { context } = nodes, now = context.currentTime;
      const ease = (param: AudioParam, to: number) => param.setTargetAtTime(to, now, 0.05);
      ease(nodes.engine.frequency, engineFrequency(state.speed, state.boosting));
      ease(nodes.engineLevel.gain, state.driving ? ENGINE_LEVEL : 0);
      ease(nodes.drift.gain, state.driving && state.drifting ? DRIFT_LEVEL : 0);
      ease(nodes.boost.gain, state.driving && state.boosting ? BOOST_LEVEL : 0);
      ease(nodes.music.gain, state.driving ? MUSIC_RACE : MUSIC_MENU);
      if (nextAt < now) nextAt = now; // after a pause, carry on from here
      for (; nextAt < now + AHEAD; nextAt += BEAT, beat++) {
        const midi = MELODY[beat % MELODY.length];
        if (midi) note(nodes, nodes.music, midi, nextAt, BEAT * 0.9, 0.5);
        if (beat % 4 === 0) note(nodes, nodes.music, BASS[(beat / 4) % BASS.length], nextAt, BEAT * 3, 0.7, 'sine');
      }
    },
    cue(name: Cue): void {
      if (!nodes || muted) return;
      for (const [midi, start, length, level] of CUES[name]) note(nodes, nodes.master, midi, nodes.context.currentTime + start, length, level, name === 'bump' ? 'square' : 'triangle');
    },
  };
}
export type Sound = ReturnType<typeof createSound>;
