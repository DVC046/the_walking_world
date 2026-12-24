// The colossus's combat tests: a post (a Hollow that never moves, never hurts and goes for the legs) and worlds on
// `TEST_MAP` holding posts, with the test colossus's Groundbreaker and sweep. Not exported from the package.
import type { Encounter, Enemy } from '@ww/shared/schemas';
import { testOptions } from '../../fixtures';
import { HOLLOW_CONTENT, place, TEST_HOLLOWLING } from '../../hollow/fixtures';
import { type InputFrame, NEUTRAL_FRAME } from '../../input';
import { createWorld, type World } from '../../world';

export const TEST_POST: Enemy = {
  ...TEST_HOLLOWLING,
  id: 'test_post',
  health: 500,
  speed: 0,
  mass: 1,
  attacks: [{ kind: 'bite', damage: 0, colossusDamage: 0, warn: 30, reach: 0.6, lunge: 0.8, cooldown: 60 }],
};

/** One that a blow shoves half its knockback. */
export const TEST_LIGHT_POST: Enemy = { ...TEST_POST, id: 'test_light_post', mass: 0.5 };

const POSTS: Encounter = {
  id: 'test_posts',
  name: 'encounter.test_posts.name',
  hint: 'encounter.test_posts.hint',
  variation: 'exploration',
  cap: 20,
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    {
      at: 1,
      kind: 'wave',
      groups: [
        { enemy: TEST_POST.id, count: 1, edge: 'any' },
        { enemy: TEST_LIGHT_POST.id, count: 1, edge: 'any' },
      ],
    },
  ],
};

/** A world on the test strip that can hold posts; the Wayfarer at its start, 6 m from the colossus. */
export function postWorld(seed = 'posts'): World {
  const options = testOptions(seed);
  return createWorld({
    ...options,
    map: { ...options.map, encounter: POSTS.id },
    content: {
      ...HOLLOW_CONTENT,
      enemies: {
        ...HOLLOW_CONTENT.enemies,
        [TEST_POST.id]: TEST_POST,
        [TEST_LIGHT_POST.id]: TEST_LIGHT_POST,
      },
      encounters: { ...HOLLOW_CONTENT.encounters, [POSTS.id]: POSTS },
    },
  });
}

/** Puts posts at these places; returns their slots. */
export function posts(world: World, at: readonly [number, number][], id = TEST_POST.id): number[] {
  return at.map(([x, z]) => place(world, id, x, z));
}

/** A frame pressing these buttons. */
export function press(buttons: number): InputFrame {
  return { ...NEUTRAL_FRAME, buttons };
}

/** The events of one type this step. */
export function eventsOf(world: World, type: string) {
  return world.events.filter((e) => e.type === type);
}
