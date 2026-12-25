import type { SimEvent } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { cueGrowls, lastGrowl, listenGrowls, resetGrowls } from './growl';

describe("the growl's hook", () => {
  it('cues each guard roused, with its enemy and place, and nothing else', () => {
    resetGrowls();
    const heard: string[] = [];
    const stop = listenGrowls((cue) => heard.push(`${cue.enemy}@${cue.step}`));
    const events: SimEvent[] = [
      { type: 'hit', step: 9, x: 0, z: 0 },
      { type: 'hollow_roused', step: 10, x: 4, z: 5, subject: 3, ref: 'a_guard' },
    ];
    cueGrowls(events);
    expect(heard).toEqual(['a_guard@10']);
    expect(lastGrowl()).toEqual({ cue: { enemy: 'a_guard', x: 4, z: 5, step: 10 }, count: 1 });
    stop();
    cueGrowls(events);
    expect(heard).toHaveLength(1);
    expect(lastGrowl().count).toBe(2);
    resetGrowls();
    expect(lastGrowl()).toEqual({ cue: null, count: 0 });
  });
});
