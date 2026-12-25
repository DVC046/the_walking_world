import type { JourneyState } from '@ww/game-core';
import { afterEach, describe, expect, it } from 'vitest';
import { currentProfile, useSaves } from '../platform/host';
import { type JourneyResult, useFlow } from './flow';
import { keepJourney, keepMap, resume, resumeAt } from './resume';

const between: JourneyState = {
  journey: 'ashen_expedition',
  kind: 'expedition',
  maps: ['broken_causeway', 'hollow_ravine', 'the_black_gate'],
  seed: 'journey/1',
  wayfarer: 'wayfarer',
  colossus: 'last_pilgrim',
  next: 1,
  carry: { vitality: 700, boons: ['keen_edge'], upgrades: [], discovered: [] },
  played: [],
  materials: { ashstone: 4 },
  memories: [],
  end: null,
};
const result = { outcome: 'fallen' } as JourneyResult;
/** The host's answers arrive a moment later. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('the journey to resume', () => {
  const stop = keepJourney();
  afterEach(() => useFlow.setState({ screen: 'title', journey: null, rest: null, result: null }));

  it('is saved at the rest and cleared at the journey end', async () => {
    useFlow.setState({ screen: 'play', journey: null });
    await keepMap(between);
    useFlow.getState().toRest(between, useFlow.getState().rest as never);
    await settle();
    expect(useSaves.getState().journey).toEqual(between);
    expect(resumeAt(useSaves.getState().journey)).toEqual({ at: 2, of: 3 });

    useFlow.getState().carryOn();
    useFlow.getState().finish(result);
    await settle();
    expect(useSaves.getState().journey).toBeNull();
  });

  it('Continue plays it from its next map; a new journey sets it down', async () => {
    await keepMap(between);
    useFlow.getState().toRest(between, useFlow.getState().rest as never);
    useFlow.setState({ screen: 'title' });
    await settle();
    resume();
    expect(useFlow.getState()).toMatchObject({ screen: 'play', journey: between, journeyed: true });

    useFlow.setState({ screen: 'title' });
    useFlow.getState().begin();
    await settle();
    expect(useSaves.getState().journey).toBeNull();
    stop();
  });

  it('a map’s end keeps what it gave, a fall too, and clears the save', async () => {
    await keepMap(between);
    await settle();
    const fell = {
      ...between,
      next: 2,
      played: [
        {
          map: 'hollow_ravine',
          seed: 'journey/1/map:1',
          summary: {
            outcome: 'fallen' as const,
            fell: 'colossus' as const,
            steps: 600,
            defeated: 3,
            lifted: 0,
            zonesBroken: 1,
            vitality: 0,
            fragments: 3,
            materials: { relic_parts: 2 },
            defeatedKinds: { ashen_maw: 1 },
            found: ['hidden_workshop'],
            memories: [],
          },
        },
      ],
      end: 'fallen' as const,
      fell: 'colossus' as const,
    };
    const before = currentProfile().materials.relic_parts ?? 0;
    await keepMap(fell);
    await settle();
    expect(currentProfile().materials.relic_parts).toBe(before + 2);
    expect(currentProfile()).toMatchObject({ journey: null });
    expect(currentProfile().maps).toContain('hollow_ravine');
    expect(currentProfile().archive).toMatchObject({ bosses: ['ashen_maw'], sites: ['hidden_workshop'] });
    expect(useSaves.getState().journey).toBeNull();
  });
});
