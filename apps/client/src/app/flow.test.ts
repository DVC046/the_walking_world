import type { JourneyState } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { initialScreen, type JourneyResult, type RestView, useFlow } from './flow';

describe('the flow', () => {
  it('opens on the title, and on the gallery only in development', () => {
    expect(initialScreen('', true)).toBe('title');
    expect(initialScreen('?gallery', true)).toBe('gallery');
    expect(initialScreen('?gallery', false)).toBe('title');
    expect(initialScreen('?lang=qps&gl=webgl2', true)).toBe('title');
  });

  it('opens the website at / on the web, the game at /play/, in a shell and in an installed app', () => {
    const web = (path: string) => ({ path, app: false });
    expect(initialScreen('', false, web('/'))).toBe('site');
    expect(initialScreen('?lang=qps', false, web('/index.html'))).toBe('site');
    expect(initialScreen('', false, web('/play/'))).toBe('title');
    expect(initialScreen('', false, web('/play'))).toBe('title');
    expect(initialScreen('', false, { path: '/', app: true })).toBe('title');
    // Development's screens open directly, wherever they are asked.
    expect(initialScreen('?gallery', true, web('/'))).toBe('gallery');
    expect(initialScreen('?play=causeway', true, web('/'))).toBe('play');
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

  it('opens the first journey on the awakening, once; an expedition completed on its ending (card M4.C4)', () => {
    useFlow.setState({ screen: 'title', awakened: false });
    useFlow.getState().begin();
    expect(useFlow.getState().screen).toBe('awakening');
    useFlow.getState().awake();
    expect(useFlow.getState()).toMatchObject({ screen: 'play', awakened: true, journeyed: true });
    useFlow.getState().begin();
    expect(useFlow.getState().screen).toBe('play');
    const result = { outcome: 'completed' } as JourneyResult;
    useFlow.getState().finish(result, true);
    expect(useFlow.getState()).toMatchObject({ screen: 'ending', result });
    useFlow.getState().finish(result);
    expect(useFlow.getState().screen).toBe('result');
  });

  it('plays a memory a map woke before its rest, or at once over it; each once, then where it came before (card M4.C5)', () => {
    const journey = {} as JourneyState;
    const rest = {} as RestView;
    useFlow.setState({ screen: 'play', awakened: true, memories: [] });
    // The host answers after the rest shows: the memory over it, then back.
    useFlow.getState().toRest(journey, rest);
    expect(useFlow.getState().screen).toBe('rest');
    useFlow.getState().remember(['the_keepers_hands']);
    expect(useFlow.getState()).toMatchObject({
      screen: 'memory',
      afterMemory: 'rest',
      memories: ['the_keepers_hands'],
    });
    useFlow.getState().remember(['the_keepers_hands', 'b']);
    expect(useFlow.getState().memories).toEqual(['the_keepers_hands', 'b']);
    useFlow.getState().remembered();
    expect(useFlow.getState()).toMatchObject({ screen: 'memory', memories: ['b'] });
    useFlow.getState().remembered();
    expect(useFlow.getState()).toMatchObject({ screen: 'rest', memories: [] });
    // Answered during the ending: it waits, and plays before the result.
    const result = { outcome: 'completed' } as JourneyResult;
    useFlow.getState().finish(result, true);
    useFlow.getState().remember(['m']);
    expect(useFlow.getState().screen).toBe('ending');
    useFlow.getState().go('result');
    expect(useFlow.getState()).toMatchObject({ screen: 'memory', afterMemory: 'result' });
    useFlow.getState().remembered();
    expect(useFlow.getState().screen).toBe('result');
    // A new journey drops what waits.
    useFlow.setState({ memories: ['m'] });
    useFlow.getState().begin();
    expect(useFlow.getState()).toMatchObject({ screen: 'play', memories: [] });
  });

  it('begins the journey chosen in the hub, and Again the same one (card M4.D2)', () => {
    useFlow.setState({ screen: 'journeys', awakened: true, chosen: null });
    const n = useFlow.getState().journeys;
    useFlow.getState().begin('quick_causeway');
    expect(useFlow.getState()).toMatchObject({ screen: 'play', chosen: 'quick_causeway', journeys: n + 1 });
    useFlow.getState().begin();
    expect(useFlow.getState()).toMatchObject({ chosen: 'quick_causeway', journeys: n + 2 });
  });
});
