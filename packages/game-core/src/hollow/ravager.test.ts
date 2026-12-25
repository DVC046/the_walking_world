// The Ravager's rules (card M1.A6, docs/game/08-enemies.md): a pursuer goes for the legs first and turns only on a
// Wayfarer standing in its way; its charge warns, stands, runs its line at the end of the warning and strikes the
// legs or the Wayfarer; the charge rests apart from its bites; equal runs hash alike. The design's numbers, test ids.
import type { Encounter, Enemy } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { testOptions } from '../fixtures';
import { hashWorld } from '../hash';
import { NEUTRAL_FRAME } from '../input';
import { runSteps, step } from '../step';
import { createWorld, type World } from '../world';
import { CHARGE_START, chargeRunSteps } from './behave';
import { HOLLOW_CONTENT, place, TEST_HOLLOWLING, TEST_QUIET } from './fixtures';
import { AIM } from './table';

const TEST_RAVAGER: Enemy = {
  ...TEST_HOLLOWLING,
  id: 'test_ravager',
  role: 'pursuer',
  health: 90,
  speed: 3.4,
  radius: 0.7,
  mass: 0.5,
  targets: { prefer: 'colossus', aggro: 6, zone: 'legs', outsideWakeOnly: false },
  behaviours: [{ kind: 'chase' }],
  attacks: [
    {
      kind: 'bite',
      damage: 12,
      colossusDamage: 12,
      warn: 36,
      reach: 1.1,
      lunge: 1,
      knockback: 0.8,
      cooldown: 90,
    },
    {
      kind: 'charge',
      damage: 18,
      colossusDamage: 30,
      warn: 45,
      length: 6,
      width: 1.4,
      speed: 12,
      knockback: 0.8,
      cooldown: 300,
    },
  ],
};
const CHARGE = TEST_RAVAGER.attacks[1] as Extract<Enemy['attacks'][number], { kind: 'charge' }>;

const RAVAGERS: Encounter = {
  ...TEST_QUIET,
  id: 'test_ravagers',
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    { at: 1, kind: 'wave', groups: [{ enemy: TEST_RAVAGER.id, count: 1, edge: 'any' }] },
  ],
};

const still = () => NEUTRAL_FRAME;

/**
 * A world whose colossus has walked ten seconds up the test strip and then stands (a stagger without end: no walk, no
 * footfalls, no supports), the Wayfarer far up the road.
 */
function standingWorld(seed: string): World {
  const options = testOptions(seed);
  const world = createWorld({
    ...options,
    map: { ...options.map, encounter: RAVAGERS.id },
    content: {
      ...HOLLOW_CONTENT,
      enemies: { ...HOLLOW_CONTENT.enemies, [TEST_RAVAGER.id]: TEST_RAVAGER },
      encounters: { ...HOLLOW_CONTENT.encounters, [RAVAGERS.id]: RAVAGERS },
    },
  });
  world.wayfarer.x = 6;
  world.wayfarer.z = 44;
  runSteps(world, 600, still);
  world.colossus.staggerUntil = 1e9;
  return world;
}

/** The front foot on the east side (its index and where it stands). */
function eastFoot(world: World): { x: number; z: number } {
  const c = world.colossus;
  let best = c.feet[0] as { x: number; z: number };
  for (const f of c.feet) if (f.x - c.x + (f.z - c.z) > best.x - c.x + (best.z - c.z)) best = f;
  return best;
}

describe('the Ravager', () => {
  it('charges the legs: it warns, stands, runs its line at the end of the warning and strikes the legs', () => {
    const world = standingWorld('charge');
    const foot = eastFoot(world);
    const i = place(world, TEST_RAVAGER.id, foot.x + 4.5, foot.z);
    const t = world.hollow.table;
    step(world, still());
    const warned = world.events.find((e) => e.type === 'warned' && e.ref === TEST_RAVAGER.id);
    expect(warned?.shape).toMatchObject({ kind: 'line', length: CHARGE.length, width: CHARGE.width });
    expect(warned?.amount).toBeGreaterThanOrEqual(CHARGE.warn);
    expect(t.motion[i]).toBe(1);
    // Toward the foot, west.
    expect(warned?.shape?.kind === 'line' && warned.shape.dx).toBeLessThan(-0.9);

    const warn = warned?.amount ?? 0;
    const run = chargeRunSteps(CHARGE, warn);
    const start = t.x[i] ?? 0;
    let zoneHit: { ref?: string; amount?: number } | undefined;
    for (let s = 1; s <= warn; s++) {
      step(world, still());
      const moved = start - (t.x[i] ?? 0);
      // It stands through the warning until its run starts.
      if (s < warn - run) expect(moved).toBeCloseTo(0, 6);
      zoneHit ??= world.events.find((e) => e.type === 'zone_hit');
    }
    // It ran up to the foot, and the strike took the legs.
    expect(start - (t.x[i] ?? 0)).toBeGreaterThan(1.5);
    expect(zoneHit?.ref).toBe('legs');
    expect(zoneHit?.amount).toBe(Math.round(CHARGE.colossusDamage * (1 - world.colossusDef.armour)));
  });

  it('rests its charge apart: it bites meanwhile, and charges again only once it has rested', () => {
    const world = standingWorld('rest');
    const foot = eastFoot(world);
    const i = place(world, TEST_RAVAGER.id, foot.x + 4.5, foot.z);
    const t = world.hollow.table;
    const lines: { step: number; length: number }[] = [];
    for (let s = 0; s < 600; s++) {
      step(world, still());
      for (const e of world.events)
        if (e.type === 'warned' && e.ref === TEST_RAVAGER.id && e.shape?.kind === 'line')
          lines.push({ step: e.step, length: e.shape.length });
    }
    const charges = lines.filter((l) => l.length === CHARGE.length);
    const bites = lines.filter((l) => l.length !== CHARGE.length);
    expect(charges.length).toBeGreaterThanOrEqual(2);
    const second = charges[1]?.step ?? 0;
    const first = charges[0]?.step ?? 0;
    expect(second - first).toBeGreaterThanOrEqual(CHARGE.warn + CHARGE.cooldown);
    expect(bites.some((b) => b.step > first && b.step < second)).toBe(true);
    expect(t.used[i]).toBe(1);
  });

  it('goes for the legs first: a Wayfarer beside its way does not turn it', () => {
    const world = standingWorld('beside');
    const foot = eastFoot(world);
    const i = place(world, TEST_RAVAGER.id, foot.x + 4.5, foot.z);
    // Within its aggro, off to the side of its way to the foot.
    world.wayfarer.x = foot.x + 4.5;
    world.wayfarer.z = foot.z + 3;
    step(world, still());
    expect(world.hollow.table.aim[i]).toBe(AIM.colossus);
    expect(world.events.some((e) => e.type === 'warned' && e.ref === TEST_RAVAGER.id)).toBe(true);
  });

  it('charges a Wayfarer who stands in its way to the legs', () => {
    const world = standingWorld('blocked');
    const foot = eastFoot(world);
    const i = place(world, TEST_RAVAGER.id, foot.x + 5, foot.z);
    const w = world.wayfarer;
    w.x = foot.x + 2.4;
    w.z = foot.z;
    const health = w.health;
    step(world, still());
    const t = world.hollow.table;
    expect(t.aim[i]).toBe(AIM.wayfarer);
    expect(t.motion[i]).toBe(1);
    let hurt = 0;
    for (let s = 0; s < 90; s++) {
      step(world, still());
      for (const e of world.events) if (e.type === 'wayfarer_hurt') hurt += e.amount ?? 0;
    }
    expect(hurt).toBe(CHARGE.damage);
    expect(w.health).toBe(health - CHARGE.damage);
  });

  it('starts a charge only within its share of the line, seen straight', () => {
    const world = standingWorld('far');
    const foot = eastFoot(world);
    const radius = Math.max(...world.colossusDef.feet.map((f) => f.radius));
    // North-east of the front foot (clear of the ruin wall west of the road), beyond its share of the line from the
    // foot's edge: it comes on, and charges once within it.
    const i = place(world, TEST_RAVAGER.id, foot.x + 4.7, foot.z + 4.7);
    const t = world.hollow.table;
    let at = Number.NaN;
    for (let s = 0; s < 120 && Number.isNaN(at); s++) {
      const reach = Math.hypot((t.x[i] ?? 0) - foot.x, (t.z[i] ?? 0) - foot.z) - radius;
      if (s === 0) expect(reach).toBeGreaterThan(CHARGE.length * CHARGE_START);
      step(world, still());
      if (world.events.some((e) => e.type === 'warned' && e.ref === TEST_RAVAGER.id)) at = reach;
    }
    expect(at).toBeLessThanOrEqual(CHARGE.length * CHARGE_START + 1e-9);
    expect(at).toBeGreaterThan(CHARGE.length * CHARGE_START - 0.2);
  });

  it('hashes equal runs alike', () => {
    const play = () => {
      const world = standingWorld('hash');
      const foot = eastFoot(world);
      place(world, TEST_RAVAGER.id, foot.x + 4.5, foot.z);
      runSteps(world, 400, still);
      return hashWorld(world);
    };
    expect(play()).toBe(play());
  });
});
