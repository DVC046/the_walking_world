// What a recipe plays, worked out before any sound (docs/systems/audio.md#the-synthesiser): a voice's loudness over
// time, the notes of a piece at a thinness and an intensity, the cues an event calls. Pure: no Web Audio here, so the
// tests read it and the synthesiser only follows it.
import type { Envelope, Music, MusicLayer, MusicNote, Sound, SoundCue } from '@ww/shared/schemas';

/** A point the loudness ramps to (linear), in seconds from the context's clock. */
export interface Point {
  t: number;
  v: number;
}

/**
 * The loudness of a voice starting at `t0` with its peak at `peak`: silent, up to the peak over the attack, down to
 * the sustain over the decay, held `hold` seconds, faded over the release. `hold` null: held until stopped (a loop);
 * the release is then the stopper's.
 */
export function envelopePoints(env: Envelope, t0: number, peak: number, hold: number | null): Point[] {
  const a = t0 + Math.max(env.attack, 0.001);
  const d = a + env.decay;
  const sustain = peak * env.sustain;
  const points: Point[] = [
    { t: t0, v: 0 },
    { t: a, v: peak },
    { t: d, v: sustain },
  ];
  if (hold === null) return points;
  const h = d + Math.max(hold, 0);
  points.push({ t: h, v: sustain }, { t: h + Math.max(env.release, 0.001), v: 0 });
  return points;
}

/** One note to sound: its layer, its pitch name, when (s from the piece's start), how long (s) and how loud. */
export interface PlannedNote {
  layer: MusicLayer;
  note: MusicNote;
  at: number;
  seconds: number;
  gain: number;
}

/** The music's state: how thin (0 the whole theme … 1 the thinnest) and how high it has risen (0, 1, 2). */
export interface MusicMood {
  thin: number;
  rise: number;
}

export const CALM: MusicMood = { thin: 0, rise: 0 };

/** Whether a layer plays at this mood. */
export function layerPlays(layer: MusicLayer, mood: MusicMood): boolean {
  return mood.thin <= (layer.thin ?? 1) && mood.rise >= (layer.rise ?? 0);
}

/** The notes of one pass of a piece at a mood, in time order; footfall layers are left to the footfalls. */
export function planMusic(m: Music, mood: MusicMood = CALM): PlannedNote[] {
  const beat = 60 / m.bpm;
  const out: PlannedNote[] = [];
  for (const layer of m.layers) {
    if ((layer.on ?? 'beat') !== 'beat' || !layerPlays(layer, mood)) continue;
    for (const note of layer.notes)
      out.push({
        layer,
        note,
        at: note.at * beat,
        seconds: note.len * beat,
        gain: layer.gain * (note.vel ?? 1),
      });
  }
  return out.sort((x, y) => x.at - y.at);
}

/** The layers that sound on a footfall at this mood (their first note each). */
export function footfallLayers(m: Music, mood: MusicMood = CALM): MusicLayer[] {
  return m.layers.filter((l) => l.on === 'footfall' && layerPlays(l, mood));
}

/**
 * Moments of the client that call a cue, beside the simulation's events (`EVENT_TYPES`): a menu's tap and back, an
 * upgrade bought in the sanctuary, a map in play (the core's hum).
 */
export const CLIENT_MOMENTS = ['tap', 'back', 'upgrade_bought', 'in_play'] as const;

/**
 * The cues an event calls: those naming its `ref` if any do, else those naming the event alone (so a fragment's pickup
 * chimes and other pickups clink). A cue with a `range` is chosen by the hearer's distance (null: no distance, all).
 */
export function cuesFor(
  sounds: readonly Sound[],
  event: string,
  ref: string | undefined,
  distance: number | null = null,
): SoundCue[] {
  const named: SoundCue[] = [];
  const plain: SoundCue[] = [];
  for (const s of sounds) {
    if (s.kind !== 'cue') continue;
    for (const on of s.on ?? []) {
      if (on.event !== event) continue;
      if (on.ref === undefined) plain.push(s);
      else if (on.ref === ref) named.push(s);
    }
  }
  const chosen = named.length > 0 ? named : plain;
  if (distance === null) return chosen;
  return chosen.filter((c) => !c.range || (distance >= (c.range.from ?? 0) && distance <= c.range.to));
}
