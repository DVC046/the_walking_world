import type { SimEvent } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { FISTS_AHEAD, SLAM_AFTER, SlamCue, threatened } from './cues';

const supports = [{ def: { action: { kind: 'slam' } } }, { def: { action: { kind: 'sweep' } } }] as never;
const charged = (step: number, subject: number, amount = 45): SimEvent => ({
  type: 'support_charged',
  step,
  x: 0,
  z: -6,
  subject,
  amount,
});
const colossus = { x: 0, z: 0, heading: 0 };

describe('the camera cues', () => {
  it('counts a warning that would strike the Wayfarer, not a struck one nor a harmless one', () => {
    const attack = (struck: boolean, damage: number) => ({
      struck,
      damage,
      shape: { kind: 'circle', x: 0, z: 0, radius: 2 },
    });
    expect(threatened({ attacks: [attack(false, 10)] } as never, 1, 1)).toBe(true);
    expect(threatened({ attacks: [attack(false, 10)] } as never, 5, 5)).toBe(false);
    expect(threatened({ attacks: [attack(true, 10)] } as never, 1, 1)).toBe(false);
    expect(threatened({ attacks: [attack(false, 0)] } as never, 1, 1)).toBe(false);
  });

  it("holds a slam's strike and fists from its wind-up until just after its blow, a sweep not", () => {
    const cue = new SlamCue();
    expect(cue.update([charged(99, 1)], { supports }, 99, colossus)).toHaveLength(0);
    const shown = cue.update([charged(100, 0)], { supports }, 100, colossus);
    expect(shown).toHaveLength(2);
    expect(shown[0]).toEqual({ x: 0, z: -6 });
    // The fists stand ahead of the body; the ground behind them lies further from the camera (+x +z).
    expect(shown[1]?.z).toBeGreaterThan(FISTS_AHEAD);
    expect(shown[1]?.x).toBeGreaterThan(0);
    expect(cue.last?.step).toBe(145);
    // The same frame's events read again start nothing new; after the blow it lets go.
    expect(cue.update([charged(100, 0)], { supports }, 145 + SLAM_AFTER, colossus)).toHaveLength(2);
    expect(cue.update([charged(100, 0)], { supports }, 146 + SLAM_AFTER, colossus)).toHaveLength(0);
  });
});
