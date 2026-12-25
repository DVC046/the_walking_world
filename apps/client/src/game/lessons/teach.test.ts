import { createWorld } from '@ww/game-core';
import { LESSONS, LESSONS_BY_ID } from '@ww/game-data';
import { describe, expect, it } from 'vitest';
import { playSample } from '../sample';
import { ARROW_GAP, allLessons, arrowAim, besideBox, lessonText, withLessons } from './teach';

const lesson = (id: string) => {
  const l = LESSONS_BY_ID[id];
  if (!l) throw new Error(id);
  return l;
};

describe('the lessons on screen', () => {
  it('teach a map the lessons the profile has not seen', () => {
    const s = playSample('?play=broken_causeway&seed=lessons');
    if ('problems' in s) throw new Error(s.problems.join('; '));
    expect(createWorld(s.options).lessons.list).toEqual([]);
    const taught = createWorld(withLessons(s.options, ['move', 'blade'])).lessons.list.map((l) => l.id);
    expect(taught).toHaveLength(LESSONS.length - 2);
    expect(taught).not.toContain('move');
    expect(taught[0]).toBe('dash');
    expect(allLessons().sort()).toEqual(LESSONS.map((l) => l.id).sort());
  });

  it('point each arrow at the ground, a control or the Resonator', () => {
    expect(arrowAim(lesson('move'))).toEqual({ to: 'ground' });
    expect(arrowAim(lesson('dash'))).toEqual({ to: 'element', testid: 'skill-dash', side: 'above' });
    expect(arrowAim(lesson('mark'))).toEqual({ to: 'element', testid: 'skill-mark', side: 'above' });
    expect(arrowAim(lesson('channel'))).toEqual({ to: 'element', testid: 'hud-interact', side: 'above' });
    expect(arrowAim(lesson('recall'))).toEqual({ to: 'element', testid: 'hud-recall', side: 'above' });
    expect(arrowAim(lesson('resonator'))).toEqual({ to: 'element', testid: 'hud-resonator', side: 'below' });
    // Every lesson's arrow is one of these.
    for (const l of LESSONS) expect(l.arrow === undefined || arrowAim(l) !== null).toBe(true);
  });

  it('say the stick on a touch screen and the keys by mouse and keyboard', () => {
    expect(lessonText(lesson('move'), 'touch')).toBe('lesson.move.text');
    expect(lessonText(lesson('move'), 'keyboard')).toBe('lesson.move.keys');
    expect(lessonText(lesson('move'), 'mouse')).toBe('lesson.move.keys');
    // A line that names no control serves every device.
    expect(lessonText(lesson('blade'), 'keyboard')).toBe('lesson.blade.text');
  });

  it('stand an arrow above a control pointing down, below the Resonator pointing up', () => {
    const box = { left: 100, top: 500, right: 160, bottom: 560 };
    const out = { x: 0, y: 0, angle: 0 };
    expect(besideBox(box, 'above', out)).toEqual({ x: 130, y: 500 - ARROW_GAP, angle: Math.PI / 2 });
    expect(besideBox(box, 'below', out)).toEqual({ x: 130, y: 560 + ARROW_GAP, angle: -Math.PI / 2 });
  });
});
