// The Black Gate played out (card M3.A4b, slow tier): over 20 seeds the guardian beats the Ashen Maw and the map in
// 3–5 minutes. The colossus stands at the arena while the Maw lives and walks on to the gate after its fall; the Maw
// roars into its phases in order, never while an attack of its own runs. Each run replays to its hash.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { PLAYERS } from '../golden/sample';
import { blackGate, playGate } from './arena.fixtures';

const MINUTE = 60 * STEPS_PER_SECOND;
const SEEDS = Array.from({ length: 20 }, (_, k) => `gate-${k + 1}`);

describe('the Black Gate played out', () => {
  it.each(SEEDS)('the guardian beats the Maw and the map in 3–5 minutes (%s)', (seed) => {
    const p = playGate(blackGate(seed), PLAYERS.guardian(seed), 8 * MINUTE);
    const w = p.world;
    expect(w.objective.summary?.outcome).toBe('completed');
    expect(w.step).toBeGreaterThanOrEqual(3 * MINUTE);
    expect(w.step).toBeLessThanOrEqual(5 * MINUTE);
    expect(p.entered).toBeGreaterThan(0);
    expect(p.fell).toBeGreaterThan(p.entered);
    // Held at the arena while it lived, it walked on to the gate after.
    expect(p.held).toBeGreaterThan(p.entered);
    expect(p.walkedAlive).toBeLessThanOrEqual(w.arena.stopAt);
    expect(w.colossus.arrived).toBe(true);
    expect(p.roars.length).toBeGreaterThanOrEqual(1);
    expect(p.midAttack).toBe(0);
    expect(p.replayed).toBe(p.hash);
  });
});
