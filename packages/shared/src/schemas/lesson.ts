// Lessons (docs/game/13-ui-ux.md, docs/systems/lessons.md): the first journey teaches by one short line and an arrow,
// each once per profile. A lesson waits for its signal, shows while no warning stands near the Wayfarer, and is over
// when one of its `done` signals has come and it has shown its `hold` (or its time runs out). The simulation raises them; the line, the
// arrow and the profile's record are the client's. The signals are primitives the rules read (ADR 0013), never ids.
import { z } from 'zod';
import { ContentId, TextKey } from './common';
import { metres, share, steps } from './units';

/**
 * What a lesson waits for and what ends it. States hold now (`start` always; `moving`; a Hollow or an unfound site
 * within `amount` m; the encounter's quiet phase; the Wayfarer outside the Wake; the Resonator's bar filled to the
 * `amount` share); events happened this step (the blade hit, a dash, a burst, a mark placed, the colossus answered a
 * mark, the Wake left, a recall, a site found, the Resonator full).
 */
export const LESSON_SIGNALS = [
  'start',
  'moving',
  'hollow_near',
  'site_near',
  'quiet',
  'outside',
  'resonator',
  'blade_hit',
  'dashed',
  'burst',
  'marked',
  'answered',
  'left_wake',
  'recalled',
  'site_found',
  'resonator_full',
] as const;
export const LessonSignal = z.enum(LESSON_SIGNALS);
export type LessonSignal = z.infer<typeof LessonSignal>;

/** The signals that need an `amount`: metres for the near ones, a share of the bar for the Resonator. */
const MEASURED: readonly LessonSignal[] = ['hollow_near', 'site_near', 'resonator'];

export const LessonWhen = z
  .object({ signal: LessonSignal, amount: z.number().min(0).max(120).optional() })
  .strict()
  .refine((w) => MEASURED.includes(w.signal) === (w.amount !== undefined), {
    message: 'hollow_near and site_near take metres, resonator a share; the others no amount',
    path: ['amount'],
  })
  .refine((w) => w.signal !== 'resonator' || share.safeParse(w.amount).success, {
    message: 'resonator takes a share of the bar (0–1)',
    path: ['amount'],
  })
  .refine((w) => w.signal === 'resonator' || w.amount === undefined || metres.safeParse(w.amount).success, {
    message: 'metres',
    path: ['amount'],
  });
export type LessonWhen = z.infer<typeof LessonWhen>;

/** Places on the ground an arrow points to; the simulation keeps the place (`world.lessons.x`, `z`). */
export const LessonPlace = z.enum(['colossus', 'hollow', 'mark', 'site']);
export type LessonPlace = z.infer<typeof LessonPlace>;
/** The buttons an arrow points to (the InputFrame's names). */
export const LessonButton = z.enum(['dash', 'burst', 'mark', 'interact', 'recall']);
export type LessonButton = z.infer<typeof LessonButton>;

export const LessonArrow = z.discriminatedUnion('to', [
  z.object({ to: z.literal('place'), place: LessonPlace }).strict(),
  z.object({ to: z.literal('button'), button: LessonButton }).strict(),
  z.object({ to: z.literal('hud'), part: z.enum(['resonator']) }).strict(),
]);
export type LessonArrow = z.infer<typeof LessonArrow>;

/** One lesson of the first journey (docs/systems/lessons.md). */
export const Lesson = z
  .object({
    $schema: z.string().optional(),
    id: ContentId,
    /** The one short line (on a touch screen, and on every device when there is no `keys`). */
    text: TextKey,
    /** The line for a mouse and keyboard, when `text` names a touch control (the stick) or teaches by its button. */
    keys: TextKey.optional(),
    /** Its place in the first journey: lessons waiting are shown lowest first, ties by id. */
    order: z.number().int().min(1).max(999),
    /** A lesson that must be over (this run or before) before this one may begin. */
    after: ContentId.optional(),
    when: LessonWhen,
    /** Any of these, while it is under way, ends it once it has shown its `hold`. */
    done: z.array(LessonWhen).min(1),
    arrow: LessonArrow.optional(),
    /** It shows at least this long, even when done at once. */
    hold: steps.min(30),
    /** Shown this long without being done, it is over anyway (counted seen). */
    timeout: steps.min(60),
  })
  .strict()
  .refine((l) => l.timeout >= l.hold, { message: 'the timeout is at least the hold', path: ['timeout'] })
  .refine((l) => l.after !== l.id, { message: 'a lesson cannot wait on itself', path: ['after'] });
export type Lesson = z.infer<typeof Lesson>;
