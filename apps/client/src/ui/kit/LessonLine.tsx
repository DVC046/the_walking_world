// A lesson's line and its arrow (card M5.C5, docs/systems/lessons.md#on-screen): one short line in a panel with Skip all,
// and an arrow that points the way it is turned. Presentational: the play screen's overlay (game/lessons/Lessons.tsx)
// places them; the gallery shows them as they are.
import type { CSSProperties, Ref } from 'react';
import { cx } from './format';
import { Button } from './kit';
import './lesson.css';

interface LessonLineProps {
  text: string;
  skipLabel: string;
  onSkip?: () => void;
  className?: string;
  testid?: string;
}

/** The line taught now, with Skip all (every lesson recorded seen). */
export function LessonLine({ text, skipLabel, onSkip, className, testid }: LessonLineProps) {
  return (
    <div className={cx('ww-panel', 'ww-lesson', className)} role="status" data-testid={testid}>
      <p className="ww-lesson-text">{text}</p>
      <Button variant="quiet" onClick={onSkip} data-testid={testid ? `${testid}-skip` : undefined}>
        {skipLabel}
      </Button>
    </div>
  );
}

interface LessonArrowProps {
  /** The way it points, in radians on the screen (0 right, π/2 down); the overlay sets it each frame instead. */
  angle?: number;
  ref?: Ref<HTMLSpanElement>;
  className?: string;
  testid?: string;
  hidden?: boolean;
}

/** The arrow to a lesson's place: its tip at the element's centre, bobbing toward what it points at. */
export function LessonArrow({ angle = Math.PI / 2, ref, className, testid, hidden }: LessonArrowProps) {
  return (
    <span
      ref={ref}
      className={cx('ww-lesson-arrow', className)}
      style={{ '--ww-lesson-angle': `${angle}rad` } as CSSProperties}
      aria-hidden="true"
      data-testid={testid}
      hidden={hidden}
    >
      <span className="ww-lesson-arrow-head" />
    </span>
  );
}
