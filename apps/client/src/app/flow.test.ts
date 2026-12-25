import type { JourneyState } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { initialScreen, useFlow } from './flow';

describe('the flow', () => {
  it('opens on the title, and on the gallery only in development', () => {
    expect(initialScreen('', true)).toBe('title');
    expect(initialScreen('?gallery', true)).toBe('gallery');
    expect(initialScreen('?gallery', false)).toBe('title');
    expect(initialScreen('?lang=qps&gl=webgl2', true)).toBe('title');
  });

  it('carries an upgrade bought at the sanctuary in the journey under way, once; none held: nothing', () => {
    useFlow.setState({ journey: null });
    useFlow.getState().carryUpgrade('stone_knuckles');
    expect(useFlow.getState().journey).toBeNull();
    const carry = { vitality: 2000, boons: ['b'], upgrades: ['u1'], discovered: [] };
    useFlow.setState({ journey: { carry } as unknown as JourneyState });
    useFlow.getState().carryUpgrade('stone_knuckles');
    useFlow.getState().carryUpgrade('stone_knuckles');
    expect(useFlow.getState().journey?.carry).toEqual({ ...carry, upgrades: ['u1', 'stone_knuckles'] });
    expect(carry.upgrades).toEqual(['u1']);
  });
});
