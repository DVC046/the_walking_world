// The determinism contract (ADR 0002): equal seeds and frames give equal hashes; a different frame or seed
// changes it; the golden hash pins the rules. If the golden hash changes on purpose, raise RULES_VERSION
// and re-pin it here, saying why in the commit; if not on purpose, it is a bug.
import { Rng } from '@ww/shared';
import { describe, expect, it } from 'vitest';
import { MAX_EVENTS_PER_STEP } from './events';
import { testOptions } from './fixtures';
import { Hasher, hashWorld } from './hash';
import { type InputFrame, NEUTRAL_FRAME } from './input';
import { runSteps, SYSTEMS, step } from './step';
import { createWorld, emit, RULES_VERSION, stream } from './world';

/** A busy, reproducible player: a new frame every few steps from its own Rng. */
function scriptedFrames(seed: string): (n: number) => InputFrame {
  const rng = new Rng(seed);
  let current: InputFrame = NEUTRAL_FRAME;
  return () => {
    if (rng.chance(0.2)) {
      current = {
        x: rng.int(-127, 127),
        y: rng.int(-127, 127),
        ax: rng.int(-20, 20),
        ay: rng.int(-20, 20),
        buttons: rng.chance(0.3) ? rng.int(0, 63) : 0,
        choose: -1,
      };
    }
    return current;
  };
}

function play(seed: string, steps: number, frames = scriptedFrames('frames')): string {
  const world = createWorld(testOptions(seed));
  runSteps(world, steps, frames);
  return hashWorld(world);
}

describe('the step', () => {
  it('runs the systems in their fixed order, input first', () => {
    expect(SYSTEMS.map((s) => s.name)).toEqual([
      'input',
      'wayfarer',
      'colossus',
      'hollow',
      'movement',
      'projectiles',
      'attacks',
      'damage',
      'recall',
      'pickups',
      'wake',
      'director',
      'objective',
      'resonator',
      'lessons',
    ]);
  });

  it('counts steps and empties the event buffer each step', () => {
    const w = createWorld(testOptions());
    emit(w, 'phase', 0, 0);
    step(w, NEUTRAL_FRAME);
    expect(w.step).toBe(1);
    expect(w.events).toEqual([]);
    for (let i = 0; i < MAX_EVENTS_PER_STEP + 3; i++) emit(w, 'hit', 0, 0);
    expect(w.events.length).toBe(MAX_EVENTS_PER_STEP);
    expect(w.eventBuffer.dropped).toBe(3);
  });

  it('gives equal hashes for equal seeds and frames over 10,000 steps', () => {
    expect(play('alpha', 10_000)).toBe(play('alpha', 10_000));
  });

  it('changes the hash for a different frame, a different seed or another step', () => {
    const base = play('alpha', 600);
    const script = scriptedFrames('frames');
    const oneOff = (n: number) => (n === 300 ? { ...NEUTRAL_FRAME, ax: 1 } : script(n));
    expect(play('alpha', 600, oneOff)).not.toBe(base);
    expect(play('beta', 600)).not.toBe(base);
    expect(play('alpha', 601)).not.toBe(base);
  });

  it('covers the random streams in the hash', () => {
    const a = createWorld(testOptions());
    const b = createWorld(testOptions());
    stream(a, 'offer').next();
    stream(b, 'offer');
    expect(hashWorld(a)).not.toBe(hashWorld(b));
    stream(b, 'offer').next();
    expect(hashWorld(a)).toBe(hashWorld(b));
  });

  it('is pinned: the golden hash of 10,000 scripted steps', () => {
    expect(RULES_VERSION).toBe(19);
    expect(play('golden', 10_000)).toBe('e947049ebfaba789');
  });
});

describe('Hasher', () => {
  it('hashes floats by their bits, −0 as 0 and every NaN alike', () => {
    const h = (v: number) => new Hasher().f64(v).digest();
    expect(h(-0)).toBe(h(0));
    expect(h(Number.NaN)).toBe(h(0 / 0));
    expect(h(0.1 + 0.2)).not.toBe(h(0.3));
    expect(new Hasher().str('ab').digest()).not.toBe(new Hasher().str('ba').digest());
    expect(new Hasher().int(-5).digest()).not.toBe(new Hasher().int(5).digest());
  });
});
