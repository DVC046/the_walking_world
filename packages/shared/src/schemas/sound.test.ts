import { describe, expect, it } from 'vitest';
import { cueSeconds, lowestHz, type Music, musicSeconds, noteHz, Sound, type SoundCue } from './sound';

const cue = (over: Partial<SoundCue> = {}): SoundCue => ({
  id: 'test_cue',
  kind: 'cue',
  group: 'world',
  gain: 0.5,
  voices: [
    {
      source: { type: 'osc', wave: 'sine', freq: 440 },
      gain: 0.5,
      env: { attack: 0.01, decay: 0.2, sustain: 0, release: 0.1 },
    },
  ],
  ...over,
});

const music = (over: Partial<Music> = {}): Music => ({
  id: 'test_music',
  kind: 'music',
  moment: 'theme',
  bpm: 60,
  beats: 4,
  bars: 1,
  loop: false,
  gain: 0.5,
  layers: [
    {
      name: 'melody',
      voices: [
        {
          source: { type: 'osc', wave: 'sine' },
          gain: 0.5,
          env: { attack: 0, decay: 0, sustain: 1, release: 0 },
        },
      ],
      gain: 0.5,
      notes: [{ at: 0, len: 4, note: 'A4' }],
    },
  ],
  ...over,
});

const messages = (value: unknown): string[] => {
  const r = Sound.safeParse(value);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('sound recipes', () => {
  it('names notes by equal temperament from A4', () => {
    expect(noteHz('A4')).toBeCloseTo(440, 6);
    expect(noteHz('A3')).toBeCloseTo(220, 6);
    expect(noteHz('C4')).toBeCloseTo(261.626, 2);
    expect(noteHz('Bb2')).toBeCloseTo(noteHz('A#2'), 9);
    expect(() => noteHz('H2')).toThrow();
  });

  it('measures a cue by its longest voice and a piece by its bars', () => {
    const c = cue();
    expect(cueSeconds(c)).toBeCloseTo(0.31, 9);
    expect(lowestHz(c)).toBe(440);
    expect(musicSeconds(music({ bpm: 120, beats: 5, bars: 5 }))).toBe(12.5);
  });

  it('accepts a plain cue and a plain piece', () => {
    expect(messages(cue())).toEqual([]);
    expect(messages(music())).toEqual([]);
  });

  it('keeps a cue short unless it loops, and a loop sustained', () => {
    const long = cue({
      voices: [{ ...cue().voices[0]!, env: { attack: 1, decay: 1, sustain: 0.5, hold: 4, release: 1 } }],
    });
    expect(messages(long).join()).toMatch(/at most 6 s/);
    expect(messages({ ...long, loop: true })).toEqual([]);
    expect(messages({ ...cue(), loop: true }).join()).toMatch(/sustain/);
  });

  it('starts a warning with its telegraph; a big one lower and longer', () => {
    const late = cue({ warning: 'small', voices: [{ ...cue().voices[0]!, delay: 0.2 }] });
    expect(messages(late).join()).toMatch(/starts with its telegraph/);
    const big = messages(cue({ warning: 'big' })).join();
    expect(big).toMatch(/lasts at least 1 s/);
    expect(big).toMatch(/160 Hz or lower/);
    const low = cue({
      warning: 'big',
      voices: [
        {
          source: { type: 'osc', wave: 'sine', freq: 50 },
          gain: 0.5,
          env: { attack: 0, decay: 0, sustain: 1, hold: 1.5, release: 0.2 },
        },
      ],
    });
    expect(messages(low)).toEqual([]);
    expect(messages({ ...low, warning: 'small' }).join()).toMatch(/at most 1.2 s/);
  });

  it('keeps every note inside its piece and a layer playing at the calmest', () => {
    const past = music({ layers: [{ ...music().layers[0]!, notes: [{ at: 2, len: 4, note: 'D4' }] }] });
    expect(messages(past).join()).toMatch(/past the piece's 4 beats/);
    const risen = music({ layers: [{ ...music().layers[0]!, rise: 1 }] });
    expect(messages(risen).join()).toMatch(/at the calmest/);
    expect(
      messages(music({ layers: [{ ...music().layers[0]!, notes: [{ at: 0, len: 1, note: 'H4' }] }] })),
    ).not.toEqual([]);
  });

  it('starts a range before it ends', () => {
    expect(messages(cue({ range: { from: 20, to: 10 } })).join()).toMatch(/range starts/);
  });
});
