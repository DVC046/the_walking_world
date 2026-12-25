import { Button, INTERACT_RADIUS, type InputFrame, NEUTRAL_FRAME } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { playSample } from '../sample';
import { Session } from '../session';
import {
  BURST_STEPS,
  burstPhase,
  COLUMN_FADE,
  columnGlow,
  interactPaint,
  makeInteractPaint,
  REACH_SHOWN,
  reachGlow,
  rewardLines,
  routeFacing,
  siteMood,
  WAKE_NEAR,
} from './look';

/** A session on the Broken Causeway whose input is `frame.now` each step. */
function causeway(): { s: Session; frame: { now: InputFrame } } {
  const sample = playSample('?play=broken_causeway&seed=sites-test');
  if ('problems' in sample) throw new Error(sample.problems.join('; '));
  const frame = { now: NEUTRAL_FRAME };
  return { s: new Session(sample.options, () => frame.now), frame };
}

const HOLD: InputFrame = { ...NEUTRAL_FRAME, buttons: Button.interact };

describe('a site on screen', () => {
  it('turns its front (+z) toward the route', () => {
    const route = [
      { x: 12, z: 0 },
      { x: 12, z: 100 },
    ];
    // East of a north-running route: it faces west; west of it, east; past its end, back toward the end.
    expect(routeFacing({ x: 36, z: 60 }, route)).toBeCloseTo(-Math.PI / 2);
    expect(routeFacing({ x: 2, z: 40 }, route)).toBeCloseTo(Math.PI / 2);
    expect(routeFacing({ x: 12, z: 120 }, route)).toBeCloseTo(Math.PI);
    expect(routeFacing({ x: 12, z: 50 }, route)).toBe(0);
  });

  it('keeps its column whole until found, then sinks it out; the burst runs once after the find', () => {
    expect(columnGlow(500, null)).toBe(1);
    expect(columnGlow(100, 100)).toBe(1);
    expect(columnGlow(100 + COLUMN_FADE / 2, 100)).toBeCloseTo(0.25);
    expect(columnGlow(100 + COLUMN_FADE, 100)).toBe(0);
    expect(burstPhase(100, null)).toBe(-1);
    expect(burstPhase(99, 100)).toBe(-1);
    expect(burstPhase(100, 100)).toBe(0);
    expect(burstPhase(100 + BURST_STEPS / 2, 100)).toBeCloseTo(0.5);
    expect(burstPhase(100 + BURST_STEPS, 100)).toBe(-1);
  });

  it('offers Interact only in reach, fills its ring over the channel, then shows what the shrine gave', () => {
    const { s, frame } = causeway();
    const site = s.world.sites.list[0];
    if (!site) throw new Error('no site on the Broken Causeway');
    expect(site.def.kind).toBe('shrine');
    const paint = makeInteractPaint();
    const w = s.world.wayfarer;
    const { x, z } = site.site.at;

    // Far: nothing offered, the site at rest, no ring on the ground.
    s.tick();
    expect(interactPaint(s.world, paint).offered).toBeNull();
    expect(siteMood(site, w.x, w.z)).toBe('rest');
    expect(reachGlow(site, x + REACH_SHOWN + 1, z)).toBe(0);
    // Coming near: it wakes, the ring shows faint.
    expect(siteMood(site, x + WAKE_NEAR - 0.5, z)).toBe('wake');
    expect(reachGlow(site, x + INTERACT_RADIUS + 2, z)).toBeGreaterThan(0);
    expect(reachGlow(site, x + INTERACT_RADIUS + 2, z)).toBeLessThan(1);

    // In reach (set down beside it): offered; held, the ring fills by the channel.
    w.x = x + 1;
    w.z = z;
    s.tick();
    expect(interactPaint(s.world, paint)).toMatchObject({ offered: 'site', hold: 0, name: site.def.name });
    expect(reachGlow(site, w.x, w.z)).toBe(1);
    frame.now = HOLD;
    const half = Math.floor(site.def.channel / 2);
    for (let i = 0; i < half; i++) s.tick();
    expect(interactPaint(s.world, paint).hold).toBeCloseTo(half / site.def.channel, 2);
    expect(siteMood(site, w.x, w.z)).toBe('wake');
    expect(s.projection().discovery).toBeNull();

    // Held to the end: found, spent, nothing more offered; the card names it and lists what it gave.
    for (let i = half; i < site.def.channel + 2 && !site.found; i++) s.tick();
    expect(site.found).toBe(true);
    expect(siteMood(site, w.x, w.z)).toBe('spent');
    expect(interactPaint(s.world, paint).offered).toBeNull();
    expect(reachGlow(site, w.x, w.z)).toBe(0);
    const p = s.projection();
    expect(p.discovery).toMatchObject({ id: site.def.id, name: site.def.name, hint: site.def.hint });
    expect(p.discovery?.rewards.map((r) => r.key)).toEqual([
      'ui.discovery.memory',
      'ui.discovery.boon',
      'ui.discovery.heal',
    ]);
    expect(p.sites[0]).toMatchObject({ discovery: site.def.id, found: true });
  });

  it("lists a once-per-profile site's rare rewards only the first time, and the resources it rolled", () => {
    const { s } = causeway();
    const site = s.world.sites.list[0];
    if (!site) throw new Error('no site');
    const lens = s.world.pickups.resources.find((r) => r.kind === 'relic');
    const parts = s.world.pickups.resources.find((r) => r.kind === 'material');
    if (!lens || !parts) throw new Error('no relic or material in the content');
    const known = {
      ...site,
      def: {
        ...site.def,
        once: 'profile' as const,
        rewards: [
          { kind: 'resource' as const, resource: lens.id, min: 1, max: 1 },
          { kind: 'resource' as const, resource: parts.id, min: 2, max: 4 },
          { kind: 'memory' as const, memory: 'the_keepers_hands' },
        ],
      },
      known: true,
      gained: [{ resource: parts.id, amount: 3 }],
    };
    expect(rewardLines(known, s.world)).toEqual([
      { key: 'ui.discovery.resource', values: { amount: 3 }, names: { name: parts.name } },
    ]);
    const first = { ...known, known: false, gained: [{ resource: lens.id, amount: 1 }, ...known.gained] };
    expect(rewardLines(first, s.world).map((r) => r.key)).toEqual([
      'ui.discovery.resource',
      'ui.discovery.resource',
      'ui.discovery.memory',
    ]);
  });

  it('offers to take a relic lying near, never while one is carried or by the fallen', () => {
    const { s } = causeway();
    s.tick();
    const p = s.world.pickups;
    const lens = p.resources.findIndex((r) => r.carried);
    expect(lens).toBeGreaterThanOrEqual(0);
    const w = s.world.wayfarer;
    p.lying.push({ x: w.x + 1, z: w.z, res: lens, amount: 1, drifting: false });
    const paint = makeInteractPaint();
    expect(interactPaint(s.world, paint)).toMatchObject({ offered: 'relic', hold: 0 });
    p.carrying = lens;
    expect(interactPaint(s.world, paint).offered).toBeNull();
    p.carrying = -1;
    w.health = 0;
    expect(interactPaint(s.world, paint).offered).toBeNull();
  });
});
