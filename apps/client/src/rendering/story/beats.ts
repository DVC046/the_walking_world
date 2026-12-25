// The story's beats (card M4.C4; docs/game/02-story.md: major beats are short, under 20 s, skippable): each beat's line
// (a text key) and how long it lasts. The screen (ui/screens/Story.tsx) keeps the time and shows the line; the scene
// (StoryCanvas.tsx, a lazy chunk) plays the beat it is given. No three.js here: the screen's chunk stays light.

export type StoryScene = 'awakening' | 'ending';

export interface Beat {
  /** The line shown through the beat. */
  readonly line: string;
  readonly seconds: number;
}

export const BEATS: Record<StoryScene, readonly Beat[]> = {
  // About 12 s: lying like a hill, the Wayfarer comes up, the core lights, it rises, it walks.
  awakening: [
    { line: 'ui.story.awakening.ash', seconds: 3 },
    { line: 'ui.story.awakening.resonator', seconds: 3 },
    { line: 'ui.story.awakening.rise', seconds: 3.5 },
    { line: 'ui.story.awakening.walk', seconds: 3 },
  ],
  // The Black Gate's: it walks up to the gate, the Resonator hums, the gate opens unasked, it walks through.
  ending: [
    { line: 'ui.story.ending.approach', seconds: 4 },
    { line: 'ui.story.ending.recognise', seconds: 3.5 },
    { line: 'ui.story.ending.open', seconds: 4 },
    { line: 'ui.story.ending.through', seconds: 4.5 },
  ],
};

/** A scene's length in s. */
export function storySeconds(scene: StoryScene): number {
  return BEATS[scene].reduce((sum, b) => sum + b.seconds, 0);
}
