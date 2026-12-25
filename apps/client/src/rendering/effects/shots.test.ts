import type { World } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../game/sample';
import {
  BOLT_HIT_Y,
  type BoltIn,
  boltAt,
  fade,
  inWave,
  PULSE_STEPS,
  pulseRing,
  TRAIL_FADE,
  trailGlow,
  wornOf,
} from './shots';

const holding = (upgrades: string[], structureSockets = 2) =>
  ({ upgrades, content: GAME_CONTENT, colossusDef: { structureSockets } }) as unknown as Pick<
    World,
    'upgrades' | 'content' | 'colossusDef'
  >;

describe('wornOf', () => {
  it('puts each upgrade on its sockets and each structure where game-core builds it', () => {
    expect(wornOf(holding(['stone_knuckles', 'turret_mount', 'twin_turrets']))).toEqual([
      { asset: 'stone_knuckles', socket: 'arm_l', structure: -1 },
      { asset: 'stone_knuckles', socket: 'arm_r', structure: -1 },
      { asset: 'crystal_turret', socket: 'back_1', structure: 0 },
      { asset: 'crystal_turret', socket: 'back_2', structure: 1 },
    ]);
  });

  it('wears a turret past the sockets but stands no structure there', () => {
    expect(wornOf(holding(['turret_mount', 'twin_turrets'], 1)).map((w) => w.structure)).toEqual([0, -1]);
  });

  it('wears nothing for nothing held', () => {
    expect(wornOf(holding([]))).toEqual([]);
  });
});

describe('boltAt', () => {
  const shot = (over: Partial<BoltIn> = {}): BoltIn => ({
    sx: 0,
    sy: 6,
    sz: -2,
    cx: 0,
    cz: 0,
    x: 0,
    z: 0,
    tx: 10,
    tz: 0,
    tr: 0,
    by: 0.4,
    flown: 0,
    ahead: 0,
    ...over,
  });
  const out = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, k: 0 };

  it('leaves from the socket', () => {
    const b = boltAt(shot(), out);
    expect([b.x, b.y, b.z, b.k]).toEqual([0, 6, -2, 0]);
  });

  it('reaches its body at the hit height, heading toward it', () => {
    const b = boltAt(shot({ x: 10, flown: 25 }), out);
    expect(b.k).toBe(1);
    expect(b.x).toBeCloseTo(10);
    expect(b.y).toBeCloseTo(BOLT_HIT_Y);
    expect(b.z).toBeCloseTo(0);
  });

  it('goes halfway at half its flight, eased on by the drawn share, never past its body', () => {
    const half = boltAt(shot({ x: 5, flown: 12.5 }), out);
    expect(half.k).toBeCloseTo(0.5);
    expect(half.y).toBeCloseTo((6 + BOLT_HIT_Y) / 2);
    expect(half.dx).toBeGreaterThan(0);
    const was = half.x;
    const on = boltAt(shot({ x: 5, flown: 12.5, ahead: 0.5 }), out);
    expect(on.x).toBeGreaterThan(was);
    const end = boltAt(shot({ x: 9.9, tr: 0.5, flown: 20, ahead: 1 }), out);
    expect(end.k).toBe(1);
    expect(end.x).toBeCloseTo(9.9);
  });
});

describe('the glows', () => {
  it('fades over its steps, none before or after, none for never', () => {
    expect(fade(10, 10, 14)).toBe(1);
    expect(fade(17, 10, 14)).toBeCloseTo(0.5);
    expect(fade(24, 10, 14)).toBe(0);
    expect(fade(9, 10, 14)).toBe(0);
    expect(fade(5, -1, 14)).toBe(0);
  });

  it('spreads the pulse ring out to its radius, then it is gone', () => {
    const r = { r: 0, k: 0 };
    expect(pulseRing(100, 100, 2, 12, r)).toEqual({ r: 2, k: 1 });
    const mid = pulseRing(100 + PULSE_STEPS / 2, 100, 2, 12, r);
    expect(mid?.r).toBeGreaterThan(7);
    expect(mid?.r).toBeLessThan(12);
    expect(pulseRing(100 + PULSE_STEPS, 100, 2, 12, r)).toBeNull();
    expect(pulseRing(99, 100, 2, 12, r)).toBeNull();
  });

  it('shows the heal for a Wayfarer in the wave only', () => {
    const wave = { kind: 'circle', x: 0, z: 0, radius: 12 } as const;
    expect(inWave(wave, 12.2, 0, 0.4)).toBe(true);
    expect(inWave(wave, 13, 0, 0.4)).toBe(false);
    expect(inWave(undefined, 0, 0, 0.4)).toBe(false);
  });

  it('glows a trail line, flaring at a burn, fading at its end', () => {
    const line = { until: 200, next: 130 };
    expect(trailGlow(line, 20, 110)).toBeCloseTo(1);
    expect(trailGlow(line, 20, 125)).toBeCloseTo(0.6);
    expect(trailGlow(line, 20, 201 - TRAIL_FADE / 2)).toBeCloseTo(0.3);
    expect(trailGlow(line, 20, 201)).toBe(0);
  });
});
