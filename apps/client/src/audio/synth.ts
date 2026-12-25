// The synthesiser (docs/systems/audio.md#the-synthesiser): plays a sound recipe with Web Audio, each voice a tone or a
// noise through its filter and envelope, a piece's notes on the context's clock. It follows plan.ts. The buses are
// mixer.ts's, the game's cues and music game.ts's and music.ts's; the gallery's listening page plays through here too.
// Nothing is made before the first touch (a pointer or a key anywhere): until then every `play` is silent. A hidden
// tab suspends the context, so nothing sounds and a looped piece's clock waits with it.
import { Rng } from '@ww/shared';
import { type CueVoice, type Music, noteHz, type SoundCue, type ToneVoice } from '@ww/shared/schemas';
import { CALM, envelopePoints, layerPlays, type MusicMood, type Point, planMusic } from './plan';

/** Something sounding: stop it (a short fade) and know when it will be silent on its own (s, the context's clock). */
export interface Playing {
  stop(): void;
  ends: number;
}

/** A piece sounding: also a footfall's beat for its footfall layers, and its mood changed while it plays. */
export interface PlayingMusic extends Playing {
  footfall(): void;
  /** The layers the mood leaves out fade out and those it lets in fade in over `fade` s: no pass is waited for. */
  setMood(mood: MusicMood, fade?: number): void;
}

let context: AudioContext | null = null;
let master: GainNode | null = null;
const noises = new Map<string, AudioBuffer>();
let touched = false;

const hidden = (): boolean => typeof document !== 'undefined' && document.visibilityState === 'hidden';

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  // The browser's rule and the game's: no sound before the player has touched the page.
  const touch = (): void => {
    touched = true;
    window.removeEventListener('pointerdown', touch, true);
    window.removeEventListener('keydown', touch, true);
  };
  window.addEventListener('pointerdown', touch, true);
  window.addEventListener('keydown', touch, true);
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (hidden()) void context.suspend();
    else void context.resume();
  });
}

/** Whether the page has been touched, and the context's state ('none' before it is made). */
export function audioState(): { touched: boolean; state: AudioContextState | 'none' } {
  return { touched, state: context ? context.state : 'none' };
}

/** The one audio context and its output, made on first use after a touch; null before it (and without Web Audio). */
export function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (!touched) return null;
  if (!context) {
    const Ctor = globalThis.AudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.8;
    master.connect(context.destination);
    warmNoises(context);
  }
  if (context.state === 'suspended' && !hidden()) void context.resume();
  return { ctx: context, out: master as GainNode };
}

const COLOURS = ['white', 'pink', 'brown'] as const;

/**
 * The noises made one by one when the page is idle after the context (card M5.D6): each is two seconds of samples,
 * a long task on a mid phone that would otherwise fall on the first hit of a fight.
 */
function warmNoises(ctx: AudioContext): void {
  const later = (f: () => void): void => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(f, { timeout: 2000 });
    else setTimeout(f, 50);
  };
  const next = (i: number): void => {
    const colour = COLOURS[i];
    if (!colour) return;
    later(() => {
      noiseBuffer(ctx, colour);
      next(i + 1);
    });
  };
  next(0);
}

/** Two seconds of noise of a colour, looped; seeded so every visit hears the same. */
function noiseBuffer(ctx: AudioContext, color: 'white' | 'pink' | 'brown'): AudioBuffer {
  const known = noises.get(color);
  if (known) return known;
  const rng = new Rng(`noise/${color}`);
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const w = rng.next() * 2 - 1;
    if (color === 'white') data[i] = w;
    else if (color === 'pink') {
      // Paul Kellet's economy pink filter.
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      data[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
    } else {
      last = (last + 0.02 * w) / 1.02;
      data[i] = last * 3.5;
    }
  }
  noises.set(color, buffer);
  return buffer;
}

function ramp(param: AudioParam, points: Point[]): void {
  const [first, ...rest] = points;
  if (!first) return;
  param.setValueAtTime(first.v, first.t);
  for (const p of rest) param.linearRampToValueAtTime(p.v, p.t);
}

interface Built {
  sources: AudioScheduledSourceNode[];
  gain: GainNode;
  ends: number;
  release: number;
}

/**
 * One voice from `t0`: its source (a tone at `freq` gliding to `to`, or noise), its filter, its wobble and its
 * envelope; `hold` null holds it until stopped.
 */
function voice(
  ctx: AudioContext,
  v: CueVoice | ToneVoice,
  dest: AudioNode,
  t0: number,
  hold: number | null,
  freq: number,
  to: number | undefined,
  peak: number,
): Built {
  const points = envelopePoints(v.env, t0, peak, hold);
  const last = points[points.length - 1] as Point;
  const ends = hold === null ? Number.POSITIVE_INFINITY : last.t;
  const length = (hold === null ? last.t : ends) - t0;
  const gain = ctx.createGain();
  ramp(gain.gain, points);

  let source: AudioScheduledSourceNode;
  let pitch: AudioParam | null = null;
  if (v.source.type === 'noise') {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer(ctx, v.source.color);
    s.loop = true;
    source = s;
  } else {
    const o = ctx.createOscillator();
    o.type = v.source.wave;
    o.frequency.setValueAtTime(freq, t0);
    if (to !== undefined) o.frequency.exponentialRampToValueAtTime(to, t0 + Math.max(length, 0.01));
    pitch = o.frequency;
    source = o;
  }

  let head: AudioNode = gain;
  if (v.filter) {
    const f = ctx.createBiquadFilter();
    f.type = v.filter.type;
    f.Q.value = v.filter.q ?? 1;
    f.frequency.setValueAtTime(v.filter.freq, t0);
    if (v.filter.to !== undefined)
      f.frequency.exponentialRampToValueAtTime(v.filter.to, t0 + Math.max(length, 0.01));
    f.connect(gain);
    head = f;
  }
  source.connect(head);
  gain.connect(dest);

  const sources = [source];
  if (v.wobble) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = v.wobble.rate;
    const depth = ctx.createGain();
    if (v.wobble.on === 'gain') {
      // A tremolo under the envelope: a second gain stage swinging around 1 − depth/2.
      const trem = ctx.createGain();
      trem.gain.value = 1 - v.wobble.depth / 2;
      depth.gain.value = v.wobble.depth / 2;
      gain.disconnect();
      gain.connect(trem);
      trem.connect(dest);
      lfo.connect(depth);
      depth.connect(trem.gain);
    } else if (pitch) {
      depth.gain.value = freq * v.wobble.depth;
      lfo.connect(depth);
      depth.connect(pitch);
    }
    sources.push(lfo);
  }
  for (const s of sources) {
    s.start(t0);
    if (Number.isFinite(ends)) s.stop(ends + 0.05);
  }
  return { sources, gain, ends, release: Math.max(v.env.release, 0.02) };
}

function stopAll(ctx: AudioContext, built: Built[]): void {
  const now = ctx.currentTime;
  for (const b of built) {
    b.gain.gain.cancelScheduledValues(now);
    b.gain.gain.setValueAtTime(b.gain.gain.value, now);
    b.gain.gain.linearRampToValueAtTime(0, now + Math.min(b.release, 0.3));
    for (const s of b.sources) {
      try {
        s.stop(now + Math.min(b.release, 0.3) + 0.05);
      } catch {
        // Already stopped.
      }
    }
  }
}

const silent: Playing = { stop: () => {}, ends: 0 };

/** Plays a cue now (or `delay` s from now) at `gain` (0–1) into `dest` (the output by default). */
export function playCue(
  cue: SoundCue,
  options: { gain?: number; delay?: number; dest?: AudioNode } = {},
): Playing {
  const a = audio();
  if (!a) return silent;
  const { ctx } = a;
  const bus = ctx.createGain();
  bus.gain.value = cue.gain * (options.gain ?? 1);
  bus.connect(options.dest ?? a.out);
  const t0 = ctx.currentTime + 0.01 + (options.delay ?? 0);
  const built = cue.voices.map((v) => {
    const start = t0 + (v.delay ?? 0);
    const hold = cue.loop ? null : (v.env.hold ?? 0);
    const freq = v.source.type === 'osc' ? v.source.freq : 0;
    const to = v.source.type === 'osc' ? v.source.to : undefined;
    return voice(ctx, v, bus, start, hold, freq, to, v.gain);
  });
  return {
    stop: () => stopAll(ctx, built),
    ends: Math.max(...built.map((b) => b.ends)),
  };
}

function noteVoices(
  ctx: AudioContext,
  voices: readonly ToneVoice[],
  dest: AudioNode,
  t0: number,
  seconds: number,
  note: string,
  gain: number,
): Built[] {
  const base = noteHz(note);
  return voices.map((v) => {
    const ratio = v.source.type === 'osc' ? (v.source.ratio ?? 1) : 1;
    const glide = v.source.type === 'osc' ? v.source.glide : undefined;
    const hold = Math.max(seconds - v.env.attack - v.env.decay, 0);
    return voice(ctx, v, dest, t0 + (v.delay ?? 0), hold, base * ratio, glide && base * glide, v.gain * gain);
  });
}

/** Every layer's notes: a layer the mood leaves out still plays, silent on its own gain, so a mood changes at once. */
const EVERY_LAYER: MusicMood = { thin: 0, rise: 2 };

/** Plays a piece once through at a mood (a loop starts again at its end until stopped). */
export function playMusic(
  m: Music,
  initial: MusicMood = CALM,
  options: { dest?: AudioNode } = {},
): PlayingMusic {
  const a = audio();
  if (!a) return { ...silent, footfall: () => {}, setMood: () => {} };
  const { ctx } = a;
  let mood = initial;
  const bus = ctx.createGain();
  bus.gain.value = m.gain;
  bus.connect(options.dest ?? a.out);
  const layerBus = new Map(
    m.layers.map((layer) => {
      const g = ctx.createGain();
      g.gain.value = layerPlays(layer, mood) ? 1 : 0;
      g.connect(bus);
      return [layer, g] as const;
    }),
  );
  const into = (layer: Music['layers'][number]): AudioNode => layerBus.get(layer) ?? bus;
  const notes = planMusic(m, EVERY_LAYER);
  const length = (m.bars * m.beats * 60) / m.bpm;
  const built: Built[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const pass = (t0: number): void => {
    // What has ended is let go, so a long loop holds only what still sounds.
    const now = ctx.currentTime;
    for (let i = built.length - 1; i >= 0; i--) if ((built[i] as Built).ends < now) built.splice(i, 1);
    for (const n of notes)
      built.push(
        ...noteVoices(ctx, n.layer.voices, into(n.layer), t0 + n.at, n.seconds, n.note.note, n.gain),
      );
    if (m.loop) {
      const next = t0 + length;
      timer = setTimeout(() => !stopped && pass(next), Math.max((next - ctx.currentTime - 0.5) * 1000, 0));
    }
  };
  const start = ctx.currentTime + 0.05;
  pass(start);
  const beat = 60 / m.bpm;
  return {
    stop: () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stopAll(ctx, built);
    },
    ends: m.loop ? Number.POSITIVE_INFINITY : start + length,
    setMood: (next, fade = 1.5) => {
      mood = next;
      const now = ctx.currentTime;
      for (const [layer, g] of layerBus) {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.linearRampToValueAtTime(layerPlays(layer, mood) ? 1 : 0, now + Math.max(fade, 0.01));
      }
    },
    footfall: () => {
      if (stopped) return;
      for (const layer of m.layers) {
        const first = layer.notes[0];
        if (layer.on === 'footfall' && layerPlays(layer, mood) && first)
          built.push(
            ...noteVoices(
              ctx,
              layer.voices,
              into(layer),
              ctx.currentTime + 0.01,
              first.len * beat,
              first.note,
              layer.gain,
            ),
          );
      }
    },
  };
}
