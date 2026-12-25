// The lessons' state (docs/systems/lessons.md): the lessons this run may still teach, in the order they are taught,
// which have been called by their signal, which are over, and the one under way: shown, or held back while a warning
// stands. The client reads it (the line, the arrow) and the profile takes `seen` (M5.C5).
import type { Lesson } from '@ww/shared/schemas';
import type { Hasher } from '../hash';

export interface LessonsState {
  /** The content's lessons the profile has not seen, by `order`, then id. */
  readonly list: readonly Lesson[];
  /** The lessons seen before this run (the start's `lessonsSeen`): a lesson's `after` may name one. */
  readonly before: ReadonlySet<string>;
  /** Per lesson of `list`: 1 once its `when` signal came (with its `after` over). */
  readonly called: Uint8Array;
  /** Per lesson of `list`: 1 once it is over (done or timed out). */
  readonly over: Uint8Array;
  /** The lesson under way, an index into `list`; −1: none. */
  current: number;
  /** It is on screen now: under way and no warning near (`calmFrom` reached). */
  shown: boolean;
  /** Steps it has been on screen (held steps not counted): its `hold` and `timeout` count these. */
  shownFor: number;
  /** One of its `done` signals came while it was under way (shown or held back). */
  done: boolean;
  /** The first step a lesson may be on screen again after a warning near the Wayfarer. */
  calmFrom: number;
  /** Whether its arrow points to a place there is now, and where (world m). */
  placed: boolean;
  x: number;
  z: number;
  /** The ids over this run, in order: the profile adds them to the lessons seen. */
  readonly seen: string[];
}

/** The lessons of `content` not in `seen`, in their teaching order. */
export function createLessons(
  content: Readonly<Record<string, Lesson>> | undefined,
  seen: readonly string[],
): LessonsState {
  const before = new Set(seen);
  const list = Object.values(content ?? {})
    .filter((l) => !before.has(l.id))
    .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return {
    list,
    before,
    called: new Uint8Array(list.length),
    over: new Uint8Array(list.length),
    current: -1,
    shown: false,
    shownFor: 0,
    done: false,
    calmFrom: 0,
    placed: false,
    x: 0,
    z: 0,
    seen: [],
  };
}

/** The lesson on screen now, or null (what the client draws). */
export function shownLesson(state: LessonsState): Lesson | null {
  return state.shown ? (state.list[state.current] ?? null) : null;
}

/** Into the world's hash (a world without lessons adds nothing: `hashWorld` skips it). */
export function hashLessons(h: Hasher, state: LessonsState): void {
  h.u32(state.list.length);
  for (let i = 0; i < state.list.length; i++)
    h.str(state.list[i]?.id ?? '')
      .u32(state.called[i] ?? 0)
      .u32(state.over[i] ?? 0);
  h.int(state.current).bool(state.shown).int(state.shownFor).bool(state.done).int(state.calmFrom);
  h.bool(state.placed).f64(state.x).f64(state.z);
  h.u32(state.seen.length);
  for (const id of state.seen) h.str(id);
}
