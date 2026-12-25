// The first journey's lessons on screen (card M5.C5, docs/systems/lessons.md#on-screen): a journey's map is given the
// content's lessons and the profile's seen ones; where each lesson's arrow points; what the profile still has to keep.
// No React, no three: the overlay (Lessons.tsx) reads these.
import type { WorldOptions } from '@ww/game-core';
import { LESSONS_BY_ID } from '@ww/game-data';
import type { Lesson } from '@ww/shared/schemas';
import type { Device } from '../../input/state';

/** `options` teaching the lessons the profile has not `seen` (the simulation leaves those out). */
export function withLessons<T extends WorldOptions>(options: T, seen: readonly string[]): T {
  return {
    ...options,
    content: { ...options.content, lessons: LESSONS_BY_ID },
    start: { ...options.start, lessonsSeen: [...seen] },
  };
}

/** Every lesson there is: Skip all records them all as seen. */
export function allLessons(): string[] {
  return Object.keys(LESSONS_BY_ID);
}

/** The line's text key for the device the input boundary last heard: a touch screen's, or a mouse and keyboard's. */
export function lessonText(lesson: Lesson, device: Device): string {
  return device === 'touch' ? lesson.text : (lesson.keys ?? lesson.text);
}

/**
 * Where a lesson's arrow points: a place on the ground (the simulation keeps it), a control by its test id (the arrow
 * above it, pointing down), the HUD's Resonator (the arrow below it, pointing up); none without an arrow.
 */
export type ArrowAim =
  | { readonly to: 'ground' }
  | { readonly to: 'element'; readonly testid: string; readonly side: 'above' | 'below' }
  | null;

export function arrowAim(lesson: Lesson): ArrowAim {
  const a = lesson.arrow;
  if (!a) return null;
  if (a.to === 'place') return { to: 'ground' };
  if (a.to === 'hud') return { to: 'element', testid: `hud-${a.part}`, side: 'below' };
  const testid = a.button === 'recall' || a.button === 'interact' ? `hud-${a.button}` : `skill-${a.button}`;
  return { to: 'element', testid, side: 'above' };
}

/** An arrow's centre and the way it points (radians on the screen: 0 right, π/2 down), in px. */
export interface ArrowAt {
  x: number;
  y: number;
  angle: number;
}

/** Px from an arrow's centre to what it points at: half its 40 px and a little air. */
export const ARROW_GAP = 28;

/** Beside an element's box (px, in the overlay): above it pointing down, or below it pointing up. */
export function besideBox(
  box: { left: number; top: number; right: number; bottom: number },
  side: 'above' | 'below',
  out: ArrowAt,
): ArrowAt {
  out.x = (box.left + box.right) / 2;
  out.y = side === 'above' ? box.top - ARROW_GAP : box.bottom + ARROW_GAP;
  out.angle = side === 'above' ? Math.PI / 2 : -Math.PI / 2;
  return out;
}
