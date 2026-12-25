import { EVENT_TYPES } from '@ww/game-core';
import {
  ENEMIES_BY_ID,
  RESOURCES_BY_ID,
  SKILLS_BY_ID,
  SOUNDS,
  STRUCTURES_BY_ID,
  SUPPORTS_BY_ID,
  WEAPONS_BY_ID,
} from '@ww/game-data';
import { MUSIC_MOMENTS, type Music, musicSeconds, type SoundCue } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { BEATS, storySeconds } from '../rendering/story/beats';
import { CLIENT_MOMENTS, cuesFor, envelopePoints, footfallLayers, planMusic } from './plan';

const cues = SOUNDS.filter((s): s is SoundCue => s.kind === 'cue');
const pieces = SOUNDS.filter((s): s is Music => s.kind === 'music');
const piece = (moment: string): Music => {
  const found = pieces.find((p) => p.moment === moment);
  if (!found) throw new Error(`no music for ${moment}`);
  return found;
};

describe('the audio plan', () => {
  it('shapes a voice: up over the attack, down to the sustain, held, released', () => {
    const env = { attack: 0.1, decay: 0.2, sustain: 0.5, release: 0.3 };
    expect(envelopePoints(env, 1, 0.8, 0.4)).toEqual([
      { t: 1, v: 0 },
      { t: 1.1, v: 0.8 },
      { t: expect.closeTo(1.3, 9), v: 0.4 },
      { t: expect.closeTo(1.7, 9), v: 0.4 },
      { t: expect.closeTo(2, 9), v: 0 },
    ]);
    // A loop stops at its sustain: the stopper releases it.
    expect(envelopePoints(env, 0, 1, null)).toHaveLength(3);
  });

  it('plays the layers a mood allows, in time, and leaves the footfall layers to the footfalls', () => {
    const combat = piece('combat');
    const names = (mood: { thin: number; rise: number }) =>
      new Set(planMusic(combat, mood).map((n) => n.layer.name));
    expect([...names({ thin: 0, rise: 0 })].sort()).toEqual(['melody', 'pulse']);
    expect(names({ thin: 0, rise: 2 }).has('brass')).toBe(true);
    expect(names({ thin: 0.8, rise: 2 }).has('melody')).toBe(false);
    expect(footfallLayers(combat).map((l) => l.name)).toEqual(['steps']);
    const times = planMusic(combat).map((n) => n.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(planMusic(piece('theme'))[0]).toMatchObject({ at: 0, note: { note: 'D4' } });
  });

  it('picks the cues an event calls: by its ref first, by the hearer distance', () => {
    expect(cuesFor(SOUNDS, 'pickup', 'resonance_fragment').map((c) => c.id)).toEqual(['fragment_pickup']);
    expect(cuesFor(SOUNDS, 'pickup', 'ashstone').map((c) => c.id)).toEqual(['material_pickup']);
    expect(cuesFor(SOUNDS, 'footfall', undefined, 6).map((c) => c.id)).toEqual(['footfall_near']);
    expect(cuesFor(SOUNDS, 'footfall', undefined, 60).map((c) => c.id)).toEqual(['footfall_far']);
    expect(cuesFor(SOUNDS, 'footfall', undefined, 200)).toEqual([]);
    expect(cuesFor(SOUNDS, 'lesson_shown', 'move')).toEqual([]);
  });
});

describe('the recipes', () => {
  const known = new Set<string>([...EVENT_TYPES, ...CLIENT_MOMENTS]);
  const refs = new Set<string>(
    [ENEMIES_BY_ID, SKILLS_BY_ID, WEAPONS_BY_ID, SUPPORTS_BY_ID, STRUCTURES_BY_ID, RESOURCES_BY_ID].flatMap(
      (by) => Object.keys(by),
    ),
  );

  it('are called by events the simulation emits or moments of the client, with refs that exist', () => {
    for (const c of cues)
      for (const on of c.on ?? []) {
        expect(known.has(on.event), `${c.id}: ${on.event}`).toBe(true);
        if (on.ref !== undefined) expect(refs.has(on.ref), `${c.id}: ${on.ref}`).toBe(true);
      }
  });

  it('give every Hollow a call and a warning, and every warning of the colossus a sound', () => {
    for (const id of Object.keys(ENEMIES_BY_ID)) {
      expect(cuesFor(SOUNDS, 'hollow_spawned', id).length, `${id} call`).toBeGreaterThan(0);
      expect(cuesFor(SOUNDS, 'warned', id).filter((c) => c.warning).length, `${id} warning`).toBeGreaterThan(
        0,
      );
    }
    for (const id of Object.keys(SUPPORTS_BY_ID))
      expect(cuesFor(SOUNDS, 'support_fired', id).length, `${id} fired`).toBeGreaterThan(0);
  });

  it('have music for every moment, the awakening and the ending as long as their beats', () => {
    for (const moment of MUSIC_MOMENTS)
      expect(
        pieces.some((p) => p.moment === moment),
        moment,
      ).toBe(true);
    expect(musicSeconds(piece('awakening'))).toBeCloseTo(storySeconds(BEATS.awakening), 6);
    expect(musicSeconds(piece('ending'))).toBeCloseTo(storySeconds(BEATS.ending), 6);
  });
});
