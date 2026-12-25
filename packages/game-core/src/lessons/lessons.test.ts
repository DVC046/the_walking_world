// The lessons' rules (docs/systems/lessons.md) on TEST_MAP with lessons written here: one at a time in their order,
// an `after` waits, the profile's seen are not taught, a hold and a timeout, a warning near holds the line back, and
// a world without lessons hashes as before.
import type { Lesson } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { circle } from '../attack/shape';
import { startAttack } from '../attack/system';
import { testOptions } from '../fixtures';
import { hashWorld } from '../hash';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { runSteps, step } from '../step';
import { createWorld, type World, type WorldStart } from '../world';
import { LESSON_CALM } from './system';

const lesson = (id: string, order: number, extra: Partial<Lesson> = {}): Lesson => ({
  id,
  text: `lesson.${id}.text`,
  order,
  when: { signal: 'start' },
  done: [{ signal: 'moving' }],
  hold: 30,
  timeout: 120,
  ...extra,
});

const LESSONS = {
  walk: lesson('walk', 1, { arrow: { to: 'place', place: 'colossus' } }),
  // Called by moving, but only once `walk` is over.
  again: lesson('again', 2, { after: 'walk', when: { signal: 'moving' }, done: [{ signal: 'dashed' }] }),
  first: lesson('first', 0, { done: [{ signal: 'recalled' }], hold: 30, timeout: 60 }),
};

function world(lessons: Record<string, Lesson>, start: Partial<WorldStart> = {}): World {
  const o = testOptions();
  return createWorld({ ...o, content: { ...o.content, lessons }, start: { ...o.start, ...start } });
}

const EAST: InputFrame = { ...NEUTRAL_FRAME, x: 127 };

function trace(w: World, steps: number, frame: (step: number) => InputFrame): string[] {
  const out: string[] = [];
  for (let i = 0; i < steps; i++) {
    step(w, frame(w.step));
    for (const e of w.events)
      if (e.type.startsWith('lesson_'))
        out.push(`${e.step} ${e.type} ${e.ref}${e.amount === undefined ? '' : ` ${e.amount}`}`);
  }
  return out;
}

describe('lessons', () => {
  it('teach one at a time, lowest order first; an `after` waits; a timeout ends one unlearned', () => {
    const w = world(LESSONS);
    expect(w.lessons.list.map((l) => l.id)).toEqual(['first', 'walk', 'again']);
    // `first` waits for a recall that never comes: over at its timeout. Then `walk`, done by moving, held its 30 steps.
    const events = trace(w, 200, (s) => (s < 100 ? NEUTRAL_FRAME : EAST));
    expect(events.slice(0, 3)).toEqual([
      '0 lesson_shown first',
      '60 lesson_over first 0',
      '60 lesson_shown walk',
    ]);
    expect(events[3]).toBe(`${Math.max(60 + 30, 100 + 1)} lesson_over walk 1`);
    // `again` was called by moving only after `walk` was over; it waits for a dash.
    expect(events[4]).toBe(`${events[3]?.split(' ')[0]} lesson_shown again`);
    expect(w.lessons.seen).toEqual(['first', 'walk']);
  });

  it('a lesson the profile has seen is not taught, and its `after` counts as over', () => {
    const w = world(LESSONS, { lessonsSeen: ['first', 'walk'] });
    expect(w.lessons.list.map((l) => l.id)).toEqual(['again']);
    const events = trace(w, 30, () => EAST);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatch(/^\d+ lesson_shown again$/);
  });

  it('a done shows its hold; the arrow follows its place', () => {
    const w = world({ walk: LESSONS.walk });
    const events = trace(w, 40, () => EAST);
    expect(events).toEqual(['0 lesson_shown walk', '30 lesson_over walk 1']);
    expect(w.lessons.current).toBe(-1);
    const v = world({ walk: LESSONS.walk });
    step(v, NEUTRAL_FRAME);
    expect(v.lessons).toMatchObject({ shown: true, placed: true, x: v.colossus.x, z: v.colossus.z });
  });

  it('never shows while a warning stands near the Wayfarer, and only after the calm', () => {
    const w = world({ walk: LESSONS.walk });
    const { x, z } = w.wayfarer;
    startAttack(w, {
      owner: 0,
      shape: circle(x + 5, z, 1),
      warn: 40,
      rest: 40,
      damage: 10,
      colossusDamage: 0,
      knockback: 0,
    });
    let shownDuringWarning = 0;
    const events: string[] = [];
    for (let i = 0; i < 120; i++) {
      step(w, NEUTRAL_FRAME);
      for (const e of w.events) if (e.type.startsWith('lesson_')) events.push(`${e.step} ${e.type}`);
      if (w.lessons.shown && w.attacks.some((a) => !a.struck)) shownDuringWarning++;
    }
    expect(shownDuringWarning).toBe(0);
    // The warning strikes at step 40; the calm runs from the last step it stood.
    expect(events).toEqual([`${39 + LESSON_CALM} lesson_shown`]);
  });

  it('a shown lesson is held back by a warning and shown again; its hold counts only shown steps', () => {
    const w = world({ walk: { ...LESSONS.walk, done: [{ signal: 'recalled' }], timeout: 60 } });
    runSteps(w, 10, () => NEUTRAL_FRAME);
    const { x, z } = w.wayfarer;
    startAttack(w, {
      owner: 0,
      shape: circle(x, z + 4, 1),
      warn: 30,
      rest: 30,
      damage: 10,
      colossusDamage: 0,
      knockback: 0,
    });
    const events = trace(w, 200, () => NEUTRAL_FRAME);
    // Held at once, shown again after the calm; the timeout counts the 10 steps shown before and the rest after.
    expect(events[0]).toMatch(/lesson_held walk$/);
    expect(events[1]).toMatch(/lesson_shown walk$/);
    expect(events[2]).toMatch(/lesson_over walk 0$/);
    const shownAgain = Number(events[1]?.split(' ')[0]);
    expect(Number(events[2]?.split(' ')[0])).toBe(shownAgain + (60 - 10));
  });

  it('a world without lessons hashes as one before them; lessons change nothing in play', () => {
    const plain = createWorld(testOptions());
    const empty = world({});
    const taught = world(LESSONS);
    const frames = (s: number): InputFrame =>
      s % 90 < 45 ? EAST : { ...NEUTRAL_FRAME, y: 127, buttons: s % 50 === 0 ? 1 : 0 };
    for (const w of [plain, empty, taught]) runSteps(w, 600, frames);
    expect(hashWorld(empty)).toBe(hashWorld(plain));
    expect(hashWorld(taught)).not.toBe(hashWorld(plain));
    expect({ ...taught.wayfarer }).toEqual({ ...plain.wayfarer });
    expect({ ...taught.colossus, feet: [] }).toEqual({ ...plain.colossus, feet: [] });
  });
});
