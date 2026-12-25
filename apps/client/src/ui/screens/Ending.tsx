// The Black Gate's ending (card M4.C4; docs/game/02-story.md#chapters, chapter 1): an expedition completed (the Ashen
// Maw fallen, the gate reached) plays it before its result (game/journey.ts `endsStory`). The colossus walks up to the
// gate and stops; the Resonator hums; unasked, the gate opens, and the colossus walks through. Skippable; the result
// follows.
import { useCallback } from 'react';
import { useFlow } from '../../app/flow';
import { useMusic } from '../../audio/music';
import { Story } from './Story';

export function Ending() {
  const go = useFlow((s) => s.go);
  useMusic('ending');
  const onEnd = useCallback(() => go('result'), [go]);
  return <Story scene="ending" onEnd={onEnd} />;
}
