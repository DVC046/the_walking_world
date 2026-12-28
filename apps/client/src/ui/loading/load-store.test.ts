import { describe, expect, it } from 'vitest';
import { useFlow } from '../../app/flow';
import { followFlow, LOAD_STEPS, loaded, loadReady, progressOf, stepOf, useLoad } from './load-store';

describe('the loading screen’s progress', () => {
  it('fills by each step’s share, in any order, to a whole bar', () => {
    expect(progressOf([])).toBe(0);
    expect(progressOf(['models', 'game'])).toBeCloseTo(0.6);
    expect(progressOf(LOAD_STEPS)).toBeCloseTo(1);
    expect(stepOf(['game'])).toBe('map');
    expect(stepOf(LOAD_STEPS)).toBeNull();
  });

  it('begins afresh each time the play screen opens, and is ready once the map draws', () => {
    const stop = followFlow();
    const first = useLoad.getState().load;
    useFlow.setState({ screen: 'play' });
    loaded('game');
    loaded('game');
    expect(useLoad.getState()).toMatchObject({ load: first + 1, done: ['game'], ready: false });
    loadReady();
    expect(useLoad.getState()).toMatchObject({ done: [...LOAD_STEPS], ready: true });
    useFlow.setState({ screen: 'rest' });
    useFlow.setState({ screen: 'play' });
    expect(useLoad.getState()).toMatchObject({ load: first + 2, done: [], ready: false });
    stop();
  });
});
