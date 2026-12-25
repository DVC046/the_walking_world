import { Button, NEUTRAL_FRAME, type SimEvent } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { windupFill } from '../../rendering/effects/telegraph';
import { playSample } from '../sample';
import { Session } from '../session';
import {
  makeSkillsPaint,
  markBlocked,
  markCost,
  markShown,
  momentFrom,
  momentPhase,
  momentWeight,
  paintSkills,
  shakeAmp,
  shakeOffset,
} from './look';

/** The causeway with the Mark pressed on the first step (the Wayfarer starts by the colossus). */
function marked() {
  const s = playSample('?play');
  if ('problems' in s) throw new Error(s.problems.join('; '));
  let pressed = false;
  const session = new Session(s.options, () => {
    if (pressed) return NEUTRAL_FRAME;
    pressed = true;
    return { ...NEUTRAL_FRAME, buttons: Button.mark };
  });
  const seen: SimEvent[] = [];
  for (let i = 0; i < 4; i++) {
    session.tick();
    seen.push(...session.events);
  }
  return { session, seen };
}

describe('the skill buttons', () => {
  it('show the mark resting and its cost after a mark; ready and open before', () => {
    const s = playSample('?play');
    if ('problems' in s) throw new Error(s.problems.join('; '));
    const fresh = new Session(s.options, () => NEUTRAL_FRAME);
    fresh.tick();
    const paint = paintSkills(fresh.world, makeSkillsPaint());
    expect(paint.mark).toEqual({ cooldown: 0, blocked: false });
    expect(markCost(fresh.world)).toBeGreaterThan(0);

    const { session } = marked();
    const after = paintSkills(session.world, makeSkillsPaint());
    expect(after.mark.cooldown).toBeGreaterThan(0.9);
    expect(after.mark.blocked).toBe(true); // its answer winds up: a second mark would fail
    expect(after.dash.cooldown).toBe(0);
  });

  it('blocks the mark when the colossus lacks the energy', () => {
    const s = playSample('?play');
    if ('problems' in s) throw new Error(s.problems.join('; '));
    const session = new Session(s.options, () => NEUTRAL_FRAME);
    session.tick();
    session.world.colossus.energy = (markCost(session.world) ?? 1) - 1;
    expect(markBlocked(session.world)).toBe(true);
  });
});

describe('the giant answers', () => {
  it('times the slam so its blow lands on the strike', () => {
    const { session, seen } = marked();
    const charged = seen.find((e) => e.type === 'support_charged');
    expect(charged).toBeDefined();
    const moment = momentFrom(charged as SimEvent, session.world);
    expect(moment?.clip).toBe('slam');
    expect(moment?.arms).toBe(true);
    const strike = (charged?.step ?? 0) + (charged?.amount ?? 0);
    expect(momentPhase(moment as NonNullable<typeof moment>, strike)).toBeCloseTo(0.7, 6);
    expect(markShown(session.world.skills, -1, session.now)).toBe(true);
    expect(markShown(session.world.skills, session.world.skills.markAt, session.now)).toBe(false);
    expect(markShown(session.world.skills, -1, session.world.skills.answerAt)).toBe(false);
  });

  it('plays the stagger over its steps and nothing for other events', () => {
    const world = { supports: [] };
    const e = { type: 'staggered', step: 100, x: 0, z: 0, amount: 120 } as const;
    const m = momentFrom(e, world);
    expect(m).toMatchObject({ clip: 'stagger', arms: false });
    expect(momentPhase(m as NonNullable<typeof m>, 220)).toBeCloseTo(1, 6);
    expect(momentFrom({ type: 'hit', step: 1, x: 0, z: 0 }, world)).toBeNull();
  });

  it('plays the pulse for the Resonance Pulse, its wave leaving on the strike (card M4.C6)', () => {
    const world = { supports: [{ def: { action: { kind: 'pulse' } } }] } as unknown as Parameters<
      typeof momentFrom
    >[1];
    const e = { type: 'support_charged', step: 100, x: 0, z: 0, subject: 0, amount: 40 } as const;
    const m = momentFrom(e, world);
    expect(m).toMatchObject({ clip: 'pulse', arms: false, subject: 0 });
    expect(momentPhase(m as NonNullable<typeof m>, 140)).toBeCloseTo(0.4, 6);
  });

  it('eases a moment in and out', () => {
    expect(momentWeight(0)).toBe(0);
    expect(momentWeight(0.5)).toBe(1);
    expect(momentWeight(0.95)).toBeCloseTo(1 / 3, 6);
    expect(momentWeight(1)).toBe(0);
  });

  it('fills a wind-up toward its strike and shows nothing after', () => {
    expect(windupFill(10, 40, 10)).toBe(0);
    expect(windupFill(10, 40, 30)).toBe(0.5);
    expect(windupFill(10, 40, 50)).toBe(-1);
    expect(windupFill(-1, 40, 20)).toBe(-1);
  });

  it('shakes less far from the blow and stops when its time is up', () => {
    expect(shakeAmp(0.4, 0, 36)).toBe(0.4);
    expect(shakeAmp(0.4, 18, 36)).toBeCloseTo(0.2, 6);
    expect(shakeAmp(0.4, 50, 36)).toBe(0);
    expect(shakeOffset(0.6, 0.4, 0.5, 10)).toBe(0);
    expect(Math.abs(shakeOffset(0.02, 0.4, 0.5, 10))).toBeGreaterThan(0);
  });
});
