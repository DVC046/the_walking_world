// The awakening (card M4.C4; docs/game/02-story.md#the-awakening-mvp): the first journey begun on this device opens on
// it, before its first map (docs/game/10-journey.md#sessions). The colossus lies like a hill in the ash, the Wayfarer
// comes up to its flank, the Resonator lights its core, it rises and starts walking: the map begins. About 12 s,
// skippable; played or skipped, the profile keeps that it was seen (`awakening`), and later journeys begin walking.
import { useCallback } from 'react';
import { useFlow } from '../../app/flow';
import { useMusic } from '../../audio/music';
import { sawAwakening } from '../../platform/host';
import { Story } from './Story';

export function Awakening() {
  const awake = useFlow((s) => s.awake);
  useMusic('awakening');
  const onEnd = useCallback(() => {
    void sawAwakening();
    awake();
  }, [awake]);
  return <Story scene="awakening" onEnd={onEnd} />;
}
