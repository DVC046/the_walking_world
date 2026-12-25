// Sounds (docs/game/12-audio.md, docs/systems/audio.md): every sound is synthesised from a recipe, oscillators and
// noise shaped by envelopes and filters. A `cue` answers an event (a footfall, a warning, a pickup); a `music` piece is
// a few layers of notes for a moment (the title, a fight, the ending). The client plays them (apps/client/src/audio);
// a recipe can be replaced by a recorded file behind the same id later. Times in seconds (audio, not the simulation).
import { z } from 'zod';
import { ContentId } from './common';
import { metres, share } from './units';

/** Seconds, for envelopes and offsets. */
const seconds = z.number().min(0).max(20);
/** An audible frequency (Hz). */
const hz = z.number().min(20).max(16_000);

/**
 * The bus a cue plays on and how it is placed: the colossus's sounds on the colossus's volume, the rest on the effects'
 * (the music has its own). The settings name the three volumes (12-audio.md#rules).
 */
export const SOUND_GROUPS = ['colossus', 'wayfarer', 'hollow', 'world', 'ui'] as const;
export const SoundGroup = z.enum(SOUND_GROUPS);
export type SoundGroup = z.infer<typeof SoundGroup>;

/** The moments the music plays for (12-audio.md#music); `theme` and `strike` are the colossus's motif, long and short. */
export const MUSIC_MOMENTS = [
  'title',
  'exploration',
  'combat',
  'boss',
  'memory',
  'awakening',
  'ending',
  'theme',
  'strike',
] as const;
export const MusicMoment = z.enum(MUSIC_MOMENTS);
export type MusicMoment = z.infer<typeof MusicMoment>;

/**
 * The loudness over time: it rises to the voice's gain over `attack`, falls to `sustain` (a share of it) over `decay`,
 * stays `hold`, then fades to silence over `release`. A loop holds its sustain until it is stopped.
 */
export const Envelope = z
  .object({ attack: seconds, decay: seconds, sustain: share, hold: seconds.optional(), release: seconds })
  .strict();
export type Envelope = z.infer<typeof Envelope>;

/** A filter on a voice, its corner moving from `freq` to `to` over the voice's length. */
export const SoundFilter = z
  .object({
    type: z.enum(['lowpass', 'highpass', 'bandpass']),
    freq: hz,
    to: hz.optional(),
    q: z.number().min(0.1).max(30).optional(),
  })
  .strict();
export type SoundFilter = z.infer<typeof SoundFilter>;

/** A slow wobble: on the loudness (tremolo, `depth` a share of it) or on the pitch (vibrato, a share of it). */
export const Wobble = z
  .object({ on: z.enum(['gain', 'pitch']), rate: z.number().min(0.1).max(40), depth: share })
  .strict();
export type Wobble = z.infer<typeof Wobble>;

export const WAVES = ['sine', 'square', 'sawtooth', 'triangle'] as const;
const Wave = z.enum(WAVES);
const Noise = z.object({ type: z.literal('noise'), color: z.enum(['white', 'pink', 'brown']) }).strict();

/** A cue's source: a tone gliding from `freq` to `to`, or noise. */
export const CueSource = z.discriminatedUnion('type', [
  z.object({ type: z.literal('osc'), wave: Wave, freq: hz, to: hz.optional() }).strict(),
  Noise,
]);
export type CueSource = z.infer<typeof CueSource>;

/** An instrument's source: a tone at `ratio` times the note's pitch (gliding to `glide` times it), or noise. */
export const ToneSource = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('osc'),
      wave: Wave,
      ratio: z.number().min(0.125).max(8).optional(),
      glide: z.number().min(0.125).max(8).optional(),
    })
    .strict(),
  Noise,
]);
export type ToneSource = z.infer<typeof ToneSource>;

const voiceFields = {
  /** Its peak loudness (0–1). */
  gain: share,
  /** It starts this long after the cue (or the note). */
  delay: seconds.optional(),
  env: Envelope,
  filter: SoundFilter.optional(),
  wobble: Wobble.optional(),
};

export const CueVoice = z.object({ source: CueSource, ...voiceFields }).strict();
export type CueVoice = z.infer<typeof CueVoice>;
export const ToneVoice = z.object({ source: ToneSource, ...voiceFields }).strict();
export type ToneVoice = z.infer<typeof ToneVoice>;

/**
 * What plays a cue: an event of the simulation by its type (`footfall`, `warned`, …), with the content id the event
 * carries in `ref` when the cue is only for that one; or a moment of the client (`tap`, `back`, `upgrade_bought`). The
 * client checks the names (apps/client/src/audio/cues.test.ts).
 */
export const SoundTrigger = z.object({ event: ContentId, ref: ContentId.optional() }).strict();
export type SoundTrigger = z.infer<typeof SoundTrigger>;

/** One cue (docs/systems/audio.md#cues). */
export const SoundCue = z
  .object({
    $schema: z.string().optional(),
    id: ContentId,
    kind: z.literal('cue'),
    group: SoundGroup,
    /** The whole cue's loudness (0–1) on its bus. */
    gain: share,
    voices: z.array(CueVoice).min(1).max(8),
    /** Plays until stopped (the core's hum, the wind outside the Wake). */
    loop: z.boolean().optional(),
    /** A warning's sound starts with its telegraph; a big attack's is lower and longer (12-audio.md#rules). */
    warning: z.enum(['small', 'big']).optional(),
    /** Heard from where it happens: silent beyond `to` m (and nearer than `from`), fading with the distance. */
    range: z.object({ from: metres.optional(), to: metres }).strict().optional(),
    on: z.array(SoundTrigger).optional(),
  })
  .strict();
export type SoundCue = z.infer<typeof SoundCue>;

/** A note: its pitch by name (`D4`, `F#3`, `Bb2`), when it starts and how long it lasts in beats, how loud (0–1). */
export const NOTE_NAME = /^[A-G](#|b)?[0-8]$/;
export const MusicNote = z
  .object({
    at: z.number().min(0).max(512),
    len: z.number().min(0.125).max(64),
    note: z.string().regex(NOTE_NAME, 'a note like D4, F#3 or Bb2'),
    vel: share.optional(),
  })
  .strict();
export type MusicNote = z.infer<typeof MusicNote>;

/** One layer of a piece: an instrument and its notes. */
export const MusicLayer = z
  .object({
    /** What it is (`drone`, `melody`, `drums`): for the listening page and the docs. */
    name: ContentId,
    voices: z.array(ToneVoice).min(1).max(4),
    gain: share,
    notes: z.array(MusicNote).min(1).max(256),
    /** It plays while the music's thinness is at most this (0 the whole theme … 1 the thinnest; 12-audio.md#rules). */
    thin: share.optional(),
    /** It joins at this intensity (0 calm, 1 the fight, 2 its height: the encounter's phase). */
    rise: z.number().int().min(0).max(2).optional(),
    /** `footfall`: its first note sounds on each of the colossus's footfalls instead of in the sequence. */
    on: z.enum(['beat', 'footfall']).optional(),
  })
  .strict();
export type MusicLayer = z.infer<typeof MusicLayer>;

/** A piece for a moment (docs/systems/audio.md#music). */
export const Music = z
  .object({
    $schema: z.string().optional(),
    id: ContentId,
    kind: z.literal('music'),
    moment: MusicMoment,
    bpm: z.number().min(30).max(200),
    /** Beats in a bar. */
    beats: z.number().int().min(2).max(8),
    bars: z.number().int().min(1).max(64),
    loop: z.boolean(),
    gain: share,
    layers: z.array(MusicLayer).min(1).max(8),
  })
  .strict();
export type Music = z.infer<typeof Music>;

/** A sound recipe: a cue or a piece of music, one file each under `sounds/`. */
export const Sound = z.discriminatedUnion('kind', [SoundCue, Music]).superRefine((s, ctx) => {
  for (const problem of s.kind === 'cue' ? cueProblems(s) : musicProblems(s))
    ctx.addIssue({ code: 'custom', ...problem });
});
export type Sound = z.infer<typeof Sound>;

// ── The numbers the client and the checks share ─────────────────────────────────────────────────────────────────────

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** A note's frequency (Hz), equal temperament, A4 = 440. */
export function noteHz(note: string): number {
  const m = /^([A-G])(#|b)?([0-8])$/.exec(note);
  if (!m) throw new Error(`not a note: ${note}`);
  const shift = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const midi = 12 * (Number(m[3]) + 1) + (SEMITONES[m[1] as string] ?? 0) + shift;
  return 440 * 2 ** ((midi - 69) / 12);
}

/** How long a voice sounds, from the cue's start to silence (a loop's once, before it is held). */
export function voiceSeconds(v: { delay?: number; env: Envelope }): number {
  return (v.delay ?? 0) + v.env.attack + v.env.decay + (v.env.hold ?? 0) + v.env.release;
}

/** How long a cue sounds (its longest voice). */
export function cueSeconds(cue: SoundCue): number {
  return Math.max(...cue.voices.map(voiceSeconds));
}

/** A piece's length once through. */
export function musicSeconds(m: Music): number {
  return (m.bars * m.beats * 60) / m.bpm;
}

/** The lowest tone in a cue (Hz; a noise voice counts by its lowpass corner, unfiltered noise not at all). */
export function lowestHz(cue: SoundCue): number {
  let low = Number.POSITIVE_INFINITY;
  for (const v of cue.voices) {
    if (v.source.type === 'osc') low = Math.min(low, v.source.freq, v.source.to ?? v.source.freq);
    else if (v.filter?.type === 'lowpass') low = Math.min(low, v.filter.freq);
  }
  return low;
}

/** A cue that is not a loop lasts at most this long (s). */
export const MAX_CUE_SECONDS = 6;
/** A warning's sound starts within this of its telegraph (s). */
export const WARNING_ONSET = 0.05;
/** A big warning lasts at least this long (s) and reaches this low (Hz); a small one lasts at most `SMALL_WARNING`. */
export const BIG_WARNING_SECONDS = 1;
export const BIG_WARNING_HZ = 160;
export const SMALL_WARNING_SECONDS = 1.2;

interface Problem {
  message: string;
  path: (string | number)[];
}

/** The rules a cue keeps beyond its shape (12-audio.md#rules). */
export function cueProblems(cue: SoundCue): Problem[] {
  const out: Problem[] = [];
  const length = cueSeconds(cue);
  if (cue.loop && !cue.voices.some((v) => v.env.sustain > 0))
    out.push({ message: 'a loop holds a sustain above 0 in some voice', path: ['voices'] });
  if (!cue.loop && length > MAX_CUE_SECONDS)
    out.push({
      message: `a cue lasts at most ${MAX_CUE_SECONDS} s (this one ${length.toFixed(2)} s)`,
      path: ['voices'],
    });
  if (cue.warning) {
    if (cue.loop) out.push({ message: 'a warning is not a loop', path: ['loop'] });
    const onset = Math.min(...cue.voices.map((v) => v.delay ?? 0));
    if (onset > WARNING_ONSET)
      out.push({
        message: `a warning starts with its telegraph (within ${WARNING_ONSET} s)`,
        path: ['voices'],
      });
    if (cue.warning === 'big' && length < BIG_WARNING_SECONDS)
      out.push({ message: `a big warning lasts at least ${BIG_WARNING_SECONDS} s`, path: ['warning'] });
    if (cue.warning === 'big' && lowestHz(cue) > BIG_WARNING_HZ)
      out.push({ message: `a big warning reaches ${BIG_WARNING_HZ} Hz or lower`, path: ['warning'] });
    if (cue.warning === 'small' && length > SMALL_WARNING_SECONDS)
      out.push({ message: `a small warning lasts at most ${SMALL_WARNING_SECONDS} s`, path: ['warning'] });
  }
  if (cue.range?.from !== undefined && cue.range.from >= cue.range.to)
    out.push({ message: 'the range starts before it ends', path: ['range', 'from'] });
  return out;
}

/** The rules a piece keeps beyond its shape: every note inside it, something playing at the calmest. */
export function musicProblems(m: Music): Problem[] {
  const out: Problem[] = [];
  const total = m.bars * m.beats;
  m.layers.forEach((layer, l) => {
    layer.notes.forEach((n, i) => {
      if (n.at + n.len > total + 1e-9)
        out.push({
          message: `the note ends past the piece's ${total} beats`,
          path: ['layers', l, 'notes', i],
        });
    });
  });
  if (!m.layers.some((l) => (l.rise ?? 0) === 0 && (l.on ?? 'beat') === 'beat'))
    out.push({ message: 'some layer plays in the sequence at the calmest', path: ['layers'] });
  return out;
}
