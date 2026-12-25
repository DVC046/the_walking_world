import { NO_CHOICE, RULES_VERSION } from '@ww/game-core';
import { dcos, dsin } from '@ww/shared';
import { describe, expect, it } from 'vitest';
import { withLessons } from '../../game/lessons/teach';
import { playSample, type Sample } from '../../game/sample';
import { Session } from '../../game/session';
import { Cheats } from '../cheats';
import { decodeReplay, encodeReplay, makeReplay, playReplay, ReplayError, replaySource } from './replay';

function sample(search: string): Sample {
  const s = playSample(search);
  if ('problems' in s) throw new Error(s.problems.join('; '));
  return s;
}

/** A run of `steps` on `s` by a player who circles, with a group sent by the dev panel (asked at step 60, applied before 61). */
function played(s: Sample, steps: number): Session {
  const cheats = new Cheats();
  const session = new Session(
    s.options,
    cheats.wrap((world) => {
      if (world.step === 60) cheats.ask({ kind: 'spawn', enemy: 0, count: 6 });
      const a = world.step / 90;
      return {
        x: Math.round(dsin(a) * 127),
        y: Math.round(dcos(a) * 127),
        ax: 0,
        ay: 0,
        buttons: world.step % 200 === 100 ? 1 : 0,
        choose: NO_CHOICE,
      };
    }),
  );
  for (let i = 0; i < steps; i++) session.tick();
  return Object.assign(session, { cheatText: cheats.text() });
}

function replayOf(s: Sample, session: Session, cheats: string) {
  return makeReplay(s, { log: session.logText(), cheats, steps: session.world.step, hash: session.hash() });
}

describe('a data map by the seed', () => {
  it('is laid out by the session seed unless the layout is asked fixed', () => {
    expect(sample('?play=broken_causeway').layout).toBe('fixed');
    expect(sample('?play=causeway&seed=a').layout).toBe('fixed');
    expect(sample('?play=broken_causeway&seed=a&layout=fixed').layout).toBe('fixed');
    const fixed = sample('?play=broken_causeway&seed=a&layout=fixed').options.map.cells;
    const seeded = ['a', 'b', 'c', 'd'].map((seed) => sample(`?play=broken_causeway&seed=${seed}`));
    expect(seeded.every((s) => s.layout === 'seeded')).toBe(true);
    expect(seeded.some((s) => s.options.map.cells.join() !== fixed.join())).toBe(true);
    // The same seed, the same map.
    expect(sample('?play=broken_causeway&seed=b').options.map.cells).toEqual(seeded[1]?.options.map.cells);
  });
});

describe('a replay', () => {
  const s = sample('?play=broken_causeway&seed=replay-test');
  const session = played(s, 900);
  const cheats = (session as Session & { cheatText: string }).cheatText;
  const replay = replayOf(s, session, cheats);

  it('names its map, seed, layout, rules and cheats', () => {
    expect(replay).toMatchObject({
      rules: RULES_VERSION,
      map: 'broken_causeway',
      seed: 'replay-test',
      layout: 'seeded',
      crowd: null,
      lessons: null,
      steps: 900,
    });
    expect(cheats).toMatch(/^c1 61:spawn:0:6$/);
  });

  it('plays back from its file to the same hash, headless and as a session at speed', () => {
    const back = decodeReplay(encodeReplay(replay));
    expect(back).toEqual(replay);
    expect(playReplay(back)).toEqual({ hash: replay.hash, steps: 900 });
    const again = new Session(sample(`?play=broken_causeway&seed=replay-test`).options, replaySource(back), {
      speed: 4,
      until: back.steps,
    });
    for (let i = 0; i < 300; i++) again.advance(1 / 60);
    expect(again.world.step).toBe(900);
    expect(again.hash()).toBe(replay.hash);
  });

  it('keeps the lessons a journey’s first map taught, so it plays back to the same hash', () => {
    const taught = { ...s, options: withLessons(s.options, ['move']) };
    const run = played(taught, 600);
    const r = replayOf(taught, run, (run as Session & { cheatText: string }).cheatText);
    expect(r.lessons).toEqual(['move']);
    expect(run.world.lessons.list.length).toBeGreaterThan(0);
    const back = decodeReplay(encodeReplay(r));
    expect(back).toEqual(r);
    expect(playReplay(back)).toEqual({ hash: r.hash, steps: 600 });
    const { lessons: _, ...before } = replay;
    expect(decodeReplay(JSON.stringify(before))).toEqual(replay);
  });

  it('refuses another rules version, a wrong count and what is not a replay', () => {
    expect(() => decodeReplay(JSON.stringify({ ...replay, rules: RULES_VERSION + 1 }))).toThrow(ReplayError);
    expect(() => decodeReplay(JSON.stringify({ ...replay, steps: 901 }))).toThrow(/not 901 steps/);
    expect(() => decodeReplay(JSON.stringify({ ...replay, layout: 'odd' }))).toThrow(ReplayError);
    expect(() => decodeReplay(JSON.stringify({ ...replay, cheats: 'c1 x' }))).toThrow(ReplayError);
    expect(() => decodeReplay(JSON.stringify({ ...replay, lessons: [1] }))).toThrow(ReplayError);
    expect(() => decodeReplay('{')).toThrow(ReplayError);
  });
});
