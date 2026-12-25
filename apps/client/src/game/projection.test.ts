import { NEUTRAL_FRAME, type SimEvent } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { createHudMemory, noteEvents } from './projection';
import { playSample } from './sample';
import { Session } from './session';

function session(search = '?play=broken_causeway'): Session {
  const s = playSample(search);
  if ('problems' in s) throw new Error(s.problems.join('; '));
  return new Session(s.options, () => NEUTRAL_FRAME);
}

const event = (over: Partial<SimEvent> & Pick<SimEvent, 'type'>): SimEvent => ({
  step: 10,
  x: 0,
  z: 0,
  ...over,
});

describe('the projection', () => {
  it('carries the meters, the zones and the progress', () => {
    const s = session();
    for (let i = 0; i < 120; i++) s.tick();
    const p = s.projection();
    expect(p.wayfarer.health).toBe(p.wayfarer.maxHealth);
    expect(p.colossus.vitality).toBeGreaterThan(0);
    expect(p.colossus.maxEnergy).toBeGreaterThan(0);
    expect(p.zones.map((z) => z.zone)).toEqual(s.world.colossus.zones.map((z) => z.zone));
    expect(p.zones.every((z) => z.hitAt === -1 && !z.broken)).toBe(true);
    expect(p.progress).toBeGreaterThanOrEqual(0);
    expect(p.progress).toBeLessThan(1);
    expect(p.paused).toBe(false);
  });

  it('remembers when a zone was hit and the encounter line its phase began with, and counts what the HUD shows', () => {
    const s = session();
    const memory = createHudMemory(s.world);
    const def = s.world.encounter.def;
    const withLine = def?.phases.findIndex((ph) => ph.message) ?? -1;
    expect(withLine).toBeGreaterThanOrEqual(0);
    noteEvents(memory, s.world, [
      event({ type: 'zone_hit', subject: 1, amount: 20 }),
      event({ type: 'hit', subject: 3 }),
      event({ type: 'phase', step: 12, subject: withLine }),
    ]);
    expect(memory.zoneHitAt[1]).toBe(10);
    expect(memory.zoneHitAt[0]).toBe(-1);
    expect(memory.line).toBe(def?.phases[withLine]?.message);
    expect(memory.lineAt).toBe(12);
    expect(memory.noted).toBe(2);
  });

  it('the first phase of the map gives its line through the session', () => {
    const s = session();
    for (let i = 0; i < 600 && !s.projection().line; i++) s.tick();
    expect(s.projection().line?.key).toMatch(/^encounter\./);
  });

  it('carries the siege on a map with an obstacle, and none without', () => {
    expect(session().projection().siege).toBeNull();
    const s = session('?play=hollow_ravine&layout=fixed');
    const siege = s.projection().siege;
    expect(siege).not.toBeNull();
    expect(siege).toMatchObject({ working: false, broken: false, progress: 0 });
    expect(siege?.z).toBe(s.world.siege.z);
  });

  it('a pause holds the steps and says so', () => {
    const s = session();
    s.setPaused(true);
    expect(s.advance(0.5)).toBe(0);
    expect(s.projection().paused).toBe(true);
    s.setPaused(false);
    expect(s.advance(1 / 30)).toBeGreaterThan(0);
  });
});
