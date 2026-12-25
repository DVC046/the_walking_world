// The scripted first journey (card M5.A1, docs/systems/lessons.md#the-scripted-first-journey): a learner plays the
// expedition's first map (the causeway) with the game's lessons and a fresh profile; it sees each lesson once, in order, never while a warning stands
// near it, and its log replays to the same hash; the same frames without lessons play the same game.
import { LESSONS_BY_ID } from '@ww/game-data';
import { describe, expect, it } from 'vitest';
import { GAME_CONTENT, SAMPLE_START } from '../golden/sample';
import { hashWorld } from '../hash';
import { expedition, nextOptions } from '../journey/journey.fixtures';
import { createLog, recordFrame } from '../log';
import { run } from '../run';
import { step } from '../step';
import { createWorld } from '../world';
import { learner } from './learner';
import { warningNear } from './signals';

/** The first journey's first map: a fresh profile begins with the expedition (docs/systems/story.md#when-they-play). */
function firstMap(seed: string) {
  return nextOptions(expedition(seed));
}

const LIMIT = 36_000;

const options = (seed: string) => ({
  ...firstMap(seed),
  content: { ...GAME_CONTENT, lessons: LESSONS_BY_ID },
});

function play(seed: string) {
  const base = firstMap(seed);
  const taught = options(seed);
  const world = createWorld(taught);
  const player = learner(seed);
  const log = createLog();
  const shown: string[] = [];
  const over: string[] = [];
  let overlaps = 0;
  while (world.step < LIMIT && !world.ended) {
    const frame = player(world);
    recordFrame(log, frame);
    step(world, frame);
    for (const e of world.events) {
      if (e.type === 'lesson_shown' && !shown.includes(e.ref ?? '')) shown.push(e.ref ?? '');
      if (e.type === 'lesson_over') over.push(`${e.ref}${e.amount ? '' : ' (timed out)'}`);
    }
    if (world.lessons.shown && warningNear(world)) overlaps++;
  }
  const replayed = run({ ...taught, log });
  const plain = run({ ...base, log });
  return { world, shown, over, overlaps, replayed, plain };
}

describe('the first journey teaches', () => {
  it.each(['first-1', 'first-2'])('each lesson once, in order, never over a warning (%s)', (seed) => {
    const { world, shown, over, overlaps, replayed, plain } = play(seed);
    const order = Object.values(LESSONS_BY_ID)
      .sort((a, b) => a.order - b.order)
      .map((l) => l.id);
    expect(world.objective.summary?.outcome).toBe('completed');
    expect(shown).toEqual(order);
    // Each over once, each by its done signal (none timed out): the learner did what each said.
    expect(over).toEqual(order);
    expect(world.lessons.seen).toEqual(order);
    expect(overlaps).toBe(0);
    // The profile keeps them: the next run teaches none.
    const next = createWorld({
      ...options(seed),
      start: { ...SAMPLE_START, lessonsSeen: world.lessons.seen },
    });
    expect(next.lessons.list).toEqual([]);
    expect(replayed.hash).toBe(hashWorld(world));
    expect(plain.world.wayfarer).toEqual(world.wayfarer);
    expect(plain.world.objective.summary).toEqual(world.objective.summary);
  });
});
