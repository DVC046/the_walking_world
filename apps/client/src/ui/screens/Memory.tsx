// The memory (card M4.C5; docs/game/02-story.md#memories, compendium/ui-and-audio.md#memory-stills): a memory a site
// gave that the Archive did not hold plays once, after the map that woke it, before the rest or the result (the flow's
// `memory`, from the host's answer: app/resume.ts `keepMap`). The story's frame (Story.tsx): three stills of the kit's
// models under a sepia grade, the memory's lines one per beat, Skip. The Archive's Remember again plays the same scene
// (`MemoryScene`). The colossus's theme under it is M5.C1's to play (docs/systems/story.md). A lazy chunk: it reads the data.
import { MEMORIES_BY_ID } from '@ww/game-data';
import { useEffect, useMemo } from 'react';
import { useFlow } from '../../app/flow';
import { useMusic } from '../../audio/music';
import { memoryBeats } from '../../rendering/story/beats';
import { Story } from './Story';

/** The memory `id` in the story's frame; `onEnd` once played or skipped (at once for a memory the data lacks). */
export function MemoryScene({ id, onEnd }: { id: string; onEnd: () => void }) {
  useMusic('memory');
  const memory = Object.hasOwn(MEMORIES_BY_ID, id) ? MEMORIES_BY_ID[id] : undefined;
  const beats = useMemo(() => memoryBeats(memory?.lines ?? []), [memory]);
  useEffect(() => {
    if (!memory) onEnd();
  }, [memory, onEnd]);
  if (!memory) return null;
  return <Story scene="memory" beats={beats} heading={memory.name} testId="memory" onEnd={onEnd} />;
}

/** The flow's memory: the first waiting, then the next, then the rest or the result it came before. */
export default function Memory() {
  const id = useFlow((s) => s.memories[0]);
  const remembered = useFlow((s) => s.remembered);
  useEffect(() => {
    if (id === undefined) remembered();
  }, [id, remembered]);
  return id === undefined ? null : <MemoryScene key={id} id={id} onEnd={remembered} />;
}
