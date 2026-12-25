// The `lessons` system (docs/systems/lessons.md), last in the step: it reads what the others did and writes only its
// own state and events, so a world with lessons plays exactly as one without. One lesson at a time: the one under way
// shows while no warning stands near the Wayfarer (`WARNING_NEAR`, then `LESSON_CALM` steps of calm), is over once a
// `done` signal came while it was under way (shown or held back) and it has shown its `hold`, or after its `timeout`
// shown; then the lowest called lesson begins. A lesson is called by its `when` signal once its `after` is over, and stays called.
import { emit, type World } from '../world';
import { placeOf, signalled, warningNear } from './signals';
import type { LessonsState } from './state';

/** Steps after the last warning near the Wayfarer before a lesson shows again (half a second). */
export const LESSON_CALM = 30;

function afterOver(state: LessonsState, after: string | undefined): boolean {
  if (after === undefined || state.before.has(after)) return true;
  return state.seen.includes(after);
}

function show(world: World, state: LessonsState, shown: boolean): void {
  if (state.shown === shown) return;
  state.shown = shown;
  const lesson = state.list[state.current];
  const w = world.wayfarer;
  emit(world, shown ? 'lesson_shown' : 'lesson_held', w.x, w.z, {
    subject: state.current,
    ref: lesson?.id ?? '',
  });
}

export function runLessons(world: World): void {
  const state = world.lessons;
  if (state.list.length === 0) return;
  if (warningNear(world)) state.calmFrom = world.step + LESSON_CALM;
  const calm = world.step >= state.calmFrom;

  // The lesson under way: done, timed out, held back or shown again.
  const current = state.list[state.current];
  if (current) {
    if (state.shown) state.shownFor++;
    if (!state.done && current.done.some((d) => signalled(world, d))) state.done = true;
    if (
      state.shown &&
      ((state.done && state.shownFor >= current.hold) || state.shownFor >= current.timeout)
    ) {
      const w = world.wayfarer;
      state.over[state.current] = 1;
      state.seen.push(current.id);
      emit(world, 'lesson_over', w.x, w.z, {
        subject: state.current,
        amount: state.done ? 1 : 0,
        ref: current.id,
      });
      state.shown = false;
      state.current = -1;
    } else show(world, state, calm);
  }

  // Lessons called by their signal now (after the lesson they wait on).
  state.list.forEach((lesson, i) => {
    if (state.called[i] || state.over[i] || !afterOver(state, lesson.after)) return;
    if (signalled(world, lesson.when)) state.called[i] = 1;
  });

  // None under way: the first called begins.
  if (state.current < 0) {
    const next = state.list.findIndex((_, i) => state.called[i] === 1 && state.over[i] === 0);
    if (next >= 0) {
      state.current = next;
      state.shownFor = 0;
      state.done = false;
      show(world, state, calm);
    }
  }

  const arrow = state.list[state.current]?.arrow;
  const at = arrow?.to === 'place' ? placeOf(world, arrow.place) : null;
  state.placed = at !== null;
  state.x = at?.x ?? 0;
  state.z = at?.z ?? 0;
}
