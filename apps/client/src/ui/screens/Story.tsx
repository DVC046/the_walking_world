// The story's frame (card M4.C4; docs/game/02-story.md: major beats are short scripted sequences, skippable): a scene
// filling the window (rendering/story/StoryCanvas.tsx, a lazy chunk) under a letterbox, one line at a time below it,
// the beats as marks, and Skip (focused: Enter or Space skips, Escape too). The beats run on their own clock
// (rendering/story/beats.ts) and the frame ends after the last one, or at Skip, once. The awakening and the ending
// (Awakening.tsx, Ending.tsx) are its two scenes; the memory (card M4.C5) plays in the same frame.
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/i18n';
import { BEATS, type StoryScene } from '../../rendering/story/beats';
import { Button } from '../kit/kit';
import './story.css';

const StoryCanvas = lazy(() => import('../../rendering/story/StoryCanvas'));

/** Skip takes the focus as the frame opens. */
function focusFirst(el: HTMLElement | null): void {
  el?.querySelector<HTMLButtonElement>('button')?.focus();
}

export function Story({ scene, onEnd }: { scene: StoryScene; onEnd: () => void }) {
  const t = useT();
  const beats = BEATS[scene];
  const [beat, setBeat] = useState(0);
  const ended = useRef(false);
  const end = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    onEnd();
  }, [onEnd]);

  useEffect(() => {
    const b = beats[beat];
    if (!b) return;
    const id = setTimeout(() => (beat + 1 < beats.length ? setBeat(beat + 1) : end()), b.seconds * 1000);
    return () => clearTimeout(id);
  }, [beat, beats, end]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') end();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [end]);

  const line = beats[beat]?.line;
  return (
    <section className="ww-story" data-testid={scene} data-beat={beat}>
      <div className="ww-story-stage">
        <Suspense fallback={null}>
          <StoryCanvas scene={scene} beat={beat} />
        </Suspense>
      </div>
      <div className="ww-story-foot">
        {line ? (
          <p key={beat} className="ww-story-line" aria-live="polite" data-testid="story-line">
            {t(line)}
          </p>
        ) : null}
        <div ref={focusFirst} className="ww-story-bar">
          <ol className="ww-story-beats" aria-label={t('ui.story.beat', { at: beat + 1, of: beats.length })}>
            {beats.map((b, i) => (
              <li key={b.line} data-done={i <= beat ? '' : undefined} />
            ))}
          </ol>
          <Button variant="quiet" data-testid="story-skip" onClick={end}>
            {t('ui.story.skip')}
          </Button>
        </div>
      </div>
    </section>
  );
}
