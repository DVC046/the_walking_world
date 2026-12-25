import { EVENT_TYPES, type SimEvent, type World } from '@ww/game-core';
import { SOUNDS } from '@ww/game-data';
import type { MusicMoment, SoundCue } from '@ww/shared/schemas';
import { describe, expect, it, vi } from 'vitest';
import { cueGrowls } from '../game/hollow/growl';
import { BandWatch } from '../game/wake/music';
import { type AudioOut, audioHeard, GameAudio } from './game';
import type { Placed } from './place';
import type { MusicMood } from './plan';

// The roar's hook needs a world with a boss in its table; its listener is taken here instead.
const roars = vi.hoisted(() => ({
  listener: null as null | ((c: { enemy: string; x: number; z: number }) => void),
}));
vi.mock('../game/boss/roar', () => ({
  listenRoars: (l: (c: { enemy: string; x: number; z: number }) => void) => {
    roars.listener = l;
    return () => {
      roars.listener = null;
    };
  },
}));

const cues = SOUNDS.filter((s): s is SoundCue => s.kind === 'cue');

/** A recorder for what the game's audio plays. */
function recorder() {
  const played: { id: string; at: Placed }[] = [];
  const stopped: string[] = [];
  const music: { moment: MusicMoment; mood: MusicMood }[] = [];
  const stings: MusicMoment[] = [];
  let footfalls = 0;
  let ended = false;
  const out: AudioOut = {
    cue: (cue, at) => {
      played.push({ id: cue.id, at });
      return { live: true, place: () => {}, stop: () => stopped.push(cue.id) };
    },
    music: (moment, mood) => music.push({ moment, mood }),
    footfall: () => {
      footfalls++;
    },
    sting: (m) => stings.push(m),
    end: () => {
      ended = true;
    },
  };
  return {
    out,
    played,
    stopped,
    music,
    stings,
    footfalls: () => footfalls,
    ended: () => ended,
    ids: () => played.map((p) => p.id),
  };
}

const world = (wx = 0, wz = 0, cx = 0, cz = 0) =>
  ({ wayfarer: { x: wx, z: wz }, colossus: { x: cx, z: cz } }) as unknown as World;
const ev = (type: SimEvent['type'], ref?: string, x = 0, z = 0): SimEvent => ({ type, step: 1, x, z, ref });

describe("the game's audio", () => {
  it('sounds every cue an event of the simulation calls, at a distance inside its range', () => {
    const missing: string[] = [];
    for (const cue of cues) {
      for (const on of cue.on ?? []) {
        if (!(EVENT_TYPES as readonly string[]).includes(on.event)) continue;
        const r = recorder();
        const audio = new GameAudio(r.out);
        const d = cue.range ? ((cue.range.from ?? 0) + Math.min(cue.range.to, 60)) / 2 : 0;
        const e = ev(on.event as SimEvent['type'], on.ref, d, 0);
        if (on.event === 'hollow_roused') {
          audio.frame(world(), [], 1);
          cueGrowls([e]);
        } else if (on.event === 'boss_roared') {
          audio.frame(world(), [], 1);
          roars.listener?.({ enemy: on.ref ?? '', x: e.x, z: e.z });
        } else audio.frame(world(), [e], 1);
        if (!r.ids().includes(cue.id)) missing.push(`${cue.id} on ${on.event}${on.ref ? `/${on.ref}` : ''}`);
        audio.dispose();
      }
    }
    expect(missing).toEqual([]);
  });

  it('hums the core for the whole map, following the colossus, and blows the wind only outside the Wake', () => {
    const r = recorder();
    const audio = new GameAudio(r.out);
    audio.frame(world(), [], 1 / 60);
    expect(r.ids()).toContain('core_hum');
    expect(audioHeard().loops).toEqual(['core_hum']);
    audio.frame(world(), [ev('wake_left')], 1 / 60);
    expect(audioHeard().loops).toEqual(['core_hum', 'wind']);
    audio.frame(world(), [ev('wake_left')], 1 / 60);
    expect(r.ids().filter((id) => id === 'wind')).toHaveLength(1); // held, not started twice
    audio.frame(world(), [ev('wake_entered')], 1 / 60);
    expect(r.stopped).toEqual(['wind']);
    expect(r.ids()).toContain('wake_edge'); // the chime coming back
    audio.dispose();
    expect(r.stopped).toEqual(['wind', 'core_hum']);
    expect(r.ended()).toBe(true);
  });

  it('plays the map’s music by its phase and thins it by the band, the footfalls on the beat', () => {
    const r = recorder();
    const audio = new GameAudio(r.out);
    audio.frame(world(), [], 1 / 60);
    expect(r.music.at(-1)).toEqual({ moment: 'exploration', mood: { thin: 0, rise: 0 } });
    new BandWatch().update('far', 5);
    audio.frame(world(), [ev('phase', 'wave'), ev('footfall')], 1 / 60);
    expect(r.music.at(-1)).toEqual({ moment: 'combat', mood: { thin: 0.7, rise: 0 } });
    expect(r.footfalls()).toBe(1);
    const told = r.music.length;
    audio.frame(world(), [], 1 / 60);
    expect(r.music).toHaveLength(told); // nothing changed, nothing said
    audio.frame(world(), [ev('mark_placed'), ev('support_fired')], 1 / 60);
    expect(r.stings).toEqual(['strike']);
    expect(audioHeard().loops).toContain('wind'); // begun far from the colossus: no `wake_left`, the wind all the same
    audio.dispose();
  });

  it('starts sixty deaths in a frame as one sound and fades what lies far', () => {
    const r = recorder();
    const audio = new GameAudio(r.out);
    audio.frame(
      world(),
      Array.from({ length: 60 }, () => ev('hollow_died')),
      1 / 60,
    );
    expect(r.ids().filter((id) => id === 'hollow_dies')).toHaveLength(1);
    audio.frame(world(), [ev('pickup', undefined, 40, 0)], 1);
    const far = r.played.at(-1);
    expect(far?.at.gain).toBeLessThan(0.5);
    audio.dispose();
  });

  it('costs next to nothing a frame: two hundred events well under half a millisecond', () => {
    const r = recorder();
    const audio = new GameAudio(r.out);
    const types = [
      'hit',
      'swung',
      'hollow_died',
      'footfall',
      'pickup',
      'warned',
      'projectile_launched',
    ] as const;
    const events = Array.from({ length: 200 }, (_, i) =>
      ev(types[i % types.length] as SimEvent['type'], undefined, i % 30, 0),
    );
    for (let i = 0; i < 50; i++) audio.frame(world(), events, 1 / 60);
    // The median of nine batches of twenty frames: a busy machine's one slow batch is not the frame's cost.
    const batches: number[] = [];
    for (let b = 0; b < 9; b++) {
      const t0 = performance.now();
      for (let i = 0; i < 20; i++) audio.frame(world(), events, 1 / 60);
      batches.push((performance.now() - t0) / 20);
    }
    expect([...batches].sort((x, y) => x - y)[4]).toBeLessThan(0.5);
    audio.dispose();
  });
});
