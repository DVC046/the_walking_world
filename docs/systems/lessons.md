# Lessons

The first journey teaches by one short line and an arrow, each lesson once per profile (docs/game/13-ui-ux.md). The
simulation's half (card M5.A1): which lesson shows now, where its arrow points, which are over. The line, the arrow and
the profile's record are the client's (M5.C5, below).

## The data

`packages/game-data/data/lessons/`, schema `Lesson` (`packages/shared/src/schemas/lesson.ts`): `text` (a key in
`locales/en/content.json`), `order` (taught lowest first, ties by id), `after` (a lesson that must be over first, this
run or before; `references.ts` checks it names one), `when` (the signal that calls it), `done` (any of these ends it),
`arrow`, `hold` (steps it shows at least, ≥ 30) and `timeout` (steps shown before it is over anyway, ≥ its hold).

| Order | Lesson | When | Done | Arrow |
| ----- | ------ | ---- | ---- | ----- |
| 1 | `move` | `start` | `moving` | the colossus |
| 2 | `blade` | a Hollow within 10 m | `blade_hit` | the nearest Hollow |
| 3 | `dash` | a Hollow within 12 m | `dashed` | the dash button |
| 4 | `mark` | a Hollow within 12 m | `marked` | the mark button |
| 5 | `answer` | `marked` | `answered` | the mark's place |
| 6 | `resonator` | the bar 60 % full | `resonator_full` | the Resonator (HUD) |
| 7 | `leave` | `quiet` | `left_wake` | the nearest unfound site |
| 8 | `channel` | a site within 8 m | `site_found` | the interact button |
| 9 | `recall` | `outside` | `recalled` | the recall button |

Each waits on the one before (`after`), so they come in this order.

## Signals

`lessons/signals.ts`, primitives the rules read, never an id (ADR 0013). **States** (true while they hold): `start`,
`moving` (above `MOVING_SPEED`, 1 m/s), `hollow_near` / `site_near` (a living Hollow, an unfound site within `amount`
m), `quiet` (the encounter's phase is a quiet one), `outside` (the Wayfarer beyond the Wake), `resonator` (the bar
filling at least the `amount` share). **Events** (this step): `blade_hit` (the weapon's `swung` hit something),
`dashed` / `burst` (`skill_used` of a skill of that action kind), `marked`, `answered` (a mark-triggered support
fired), `left_wake`, `recalled`, `site_found`, `resonator_full`. A boon chosen is no signal: the offer pauses the step,
so the lessons never see it.

## The rules

`lessons/system.ts`, the `lessons` system, last in the step (after `resonator`): it reads what the others did and writes
only `world.lessons` and its events, so a world with lessons plays exactly as one without (the first-journey test plays
the same log both ways).

- **Called:** a lesson not over whose `after` is over is called the first step its `when` holds, and stays called.
- **One at a time:** with none under way, the called lesson lowest in the order begins.
- **Never during a warning:** a lesson under way shows only while no attack warns within `WARNING_NEAR` (10 m) of the
  Wayfarer's place (`inShape` padded), and `LESSON_CALM` (30) steps after the last that did. Shown, a warning holds it
  back (`lesson_held`); calm again, it shows again (`lesson_shown`).
- **Over:** once a `done` signal came while it was under way (shown or held back) and it has shown its `hold` steps, or
  after `timeout` steps shown: `lesson_over` (`amount` 1 done, 0 timed out); its id joins `seen`.
- **Once per profile:** `createWorld` takes `start.lessonsSeen` (the profile's); those are not taught again and count as
  over for an `after`.

**State** (`LessonsState`): `list` (the lessons this run may teach, in order), `called`, `over`, `current` (−1: none),
`shown`, `shownFor`, `done`, `calmFrom`, the arrow's place (`placed`, `x`, `z`: the colossus, the nearest Hollow, the
last mark, the nearest unfound site) and `seen`. `shownLesson(state)` is the lesson on screen or null. The hash covers it
only when the world has lessons, so runs without them (every golden run) keep their hashes.

## The scripted first journey

`lessons/learner.ts`: a player who does what the line on screen says (taps or holds its button, marks again for the
answer, walks down its own flow field to the site the arrow points to and holds interact there) and otherwise plays the
guardian (scripted.md). `first-journey.slow.test.ts` plays the expedition's first map with it on two seeds: each lesson
shown and over once, in order, each by its done signal; none shown while a warning stands near; the map completed; its
log replays to the same hash; the same log without lessons plays the same game; a next run given `seen` teaches none.

## The client's half (M5.C5)

- Pass the content's lessons (`LESSONS_BY_ID`) as `content.lessons` and the profile's seen lessons as
  `start.lessonsSeen` on every map (`journeyStart` does not carry them; after a map, add `world.lessons.seen` to the
  profile).
- Draw `shownLesson(world.lessons)`: its `text`, and its arrow: to the ground at (`x`, `z`) when `placed`, to its button,
  or to the Resonator.
- **Skip all** is the client's alone: it hides the lessons and records every lesson as seen. The simulation needs no
  input for it, since a lesson changes nothing in play; the run goes on raising lessons nobody shows, its hash the same.
