// The Ashen Maw's body and attacks (card M3.A4a, docs/systems/boss.md): it goes for the legs whatever the
// Wayfarer does; its maul warns its 75 steps at the foot and strikes the legs; its ring warns round itself when the
// Wayfarer stands in it; below 60 % each maul opens weak points that make it take more and, broken, interrupt the
// maul and stun it; Groundbreaker interrupts a maul and stuns it; below 30 % it burrows to where the Wayfarer stands;
// equal runs hash alike. The design's numbers under test ids.
import { describe, expect, it } from 'vitest';
import { MAUL_RADIUS } from '../../attack/plan';
import { circle } from '../../attack/shape';
import { findAttack } from '../../attack/system';
import { strikeBlow } from '../../colossus/combat/strike';
import { hitTarget } from '../../damage';
import { hashWorld } from '../../hash';
import { runSteps, step } from '../../step';
import type { World } from '../../world';
import { LEAP_STEPS } from '../behave';
import { place } from '../fixtures';
import { AIM, MOTION } from '../table';
import { BURROW_MIN, MAUL_START } from './attacks';
import { bossWorld, eastFoot, type Leap, type Maul, type Ring, still, TEST_MAW } from './fixtures';
import { bossRow } from './state';
import { WEAK_STUN, WEAK_TAKEN, weakPointsOf } from './weak';

const MAUL = TEST_MAW.attacks[0] as Maul;
const RING = TEST_MAW.attacks[1] as Ring;
const REAR = TEST_MAW.phases?.[0]?.weakPoints?.open ?? 0;
const SAC = TEST_MAW.phases?.[0]?.weakPoints?.health ?? 0;
const LEAP = TEST_MAW.phases?.[1]?.attacks[1] as Leap;

/** A Maw at the east front foot, its edge `gap` m from the foot's, the foot's place. */
function atFoot(world: World, gap = MAUL_START / 2): { i: number; foot: ReturnType<typeof eastFoot> } {
  const foot = eastFoot(world);
  const i = place(world, TEST_MAW.id, foot.x + foot.radius + TEST_MAW.radius + gap, foot.z);
  return { i, foot };
}

/** Puts the Maw in slot `i` at `share` of its health straight into phase `p`, its roar behind it (phases.test.ts). */
function inPhase(world: World, i: number, p: number, share: number): void {
  const t = world.hollow.table;
  const b = world.hollow.boss;
  bossRow(b, t, i);
  t.health[i] = TEST_MAW.health * share;
  b.seen[i] = t.health[i] ?? 0;
  b.phase[i] = p;
}

function warnedOf(world: World) {
  return world.events.find((e) => e.type === 'warned' && e.ref === TEST_MAW.id);
}

/** Steps until `stop` holds (at most `limit`), collecting the events of the types asked for. */
function collect(world: World, limit: number, types: string[], stop = () => false) {
  const seen: { type: string; step: number; amount?: number; ref?: string }[] = [];
  for (let s = 0; s < limit && !stop(); s++) {
    step(world, still());
    for (const e of world.events) if (types.includes(e.type)) seen.push(e);
  }
  return seen;
}

describe('the Ashen Maw', () => {
  it('mauls the legs: a circle at the foot warned its 75 steps, then the legs and the stability take it', () => {
    const world = bossWorld('maul');
    const { i, foot } = atFoot(world);
    const t = world.hollow.table;
    step(world, still());
    const warned = warnedOf(world);
    expect(warned?.amount).toBe(MAUL.warn);
    expect(warned?.shape).toMatchObject({ kind: 'circle', x: foot.x, z: foot.z, radius: MAUL_RADIUS });
    expect(t.motion[i]).toBe(MOTION.maul);
    expect(t.aim[i]).toBe(AIM.colossus);
    const stability = world.colossus.stability;
    const at = t.x[i];
    const hits = collect(world, MAUL.warn, ['zone_hit', 'struck']);
    // It stands through the warning; the strike lands on its last step.
    expect(t.x[i]).toBe(at);
    expect(hits.find((e) => e.type === 'zone_hit')).toMatchObject({
      ref: 'legs',
      amount: Math.round(MAUL.colossusDamage * (1 - world.colossusDef.armour)),
    });
    expect(hits.find((e) => e.type === 'struck')?.step).toBe((warned?.step ?? 0) + MAUL.warn);
    // A stagger without end holds the stability (damage.ts); unstaggered it wears.
    expect(world.colossus.stability).toBe(stability);
  });

  it('mauls again only once its own clock has run from the strike', () => {
    const world = bossWorld('again');
    atFoot(world);
    const warns = collect(world, 900, ['warned']).filter((e) => e.ref === TEST_MAW.id);
    expect(warns.length).toBeGreaterThanOrEqual(2);
    const [first, second] = warns;
    expect((second?.step ?? 0) - (first?.step ?? 0)).toBeGreaterThanOrEqual(MAUL.warn + MAUL.cooldown);
  });

  it('wears the stability with each maul when the colossus is not staggered', () => {
    const world = bossWorld('stability');
    world.colossus.staggerUntil = -1;
    const { i } = atFoot(world);
    const before = world.colossus.stability;
    collect(world, 400, [], () => (world.colossus.stability ?? before) < before);
    expect(world.hollow.table.used[i]).toBe(1);
    expect(before - world.colossus.stability).toBe(MAUL.stability);
  });

  it('goes for the legs whatever the Wayfarer does, and rings the ground round itself when they stand in it', () => {
    const world = bossWorld('ring');
    // Away from the foot: no maul yet; the Wayfarer within the ring.
    // North up the road, clear of the feet and the walls.
    const i = place(world, TEST_MAW.id, world.colossus.x, world.colossus.z + 10);
    const t = world.hollow.table;
    const w = world.wayfarer;
    w.x = (t.x[i] ?? 0) + 3;
    w.z = t.z[i] ?? 0;
    step(world, still());
    const warned = warnedOf(world);
    expect(t.aim[i]).toBe(AIM.colossus);
    expect(t.motion[i]).toBe(MOTION.ring);
    expect(warned?.amount).toBe(RING.warn);
    expect(warned?.shape).toMatchObject({ kind: 'circle', radius: RING.radius });
    const health = w.health;
    const hurt = collect(world, RING.warn, ['wayfarer_hurt']);
    expect(hurt.length).toBe(1);
    expect(hurt[0]?.amount).toBeGreaterThan(0);
    expect(hurt[0]?.amount).toBeLessThanOrEqual(RING.damage);
    expect(w.health).toBeLessThan(health);
  });

  it('opens its weak points for the rear below 60 %: it takes more, and one broken interrupts the maul and stuns it', () => {
    const world = bossWorld('sacs');
    const { i } = atFoot(world);
    const t = world.hollow.table;
    inPhase(world, i, 0, 0.5);
    step(world, still());
    expect(world.hollow.boss.phase[i]).toBe(0);
    const warned = warnedOf(world);
    expect(warned?.amount).toBe(REAR);
    const opened = world.events.find((e) => e.type === 'weak_point_opened');
    expect(opened).toMatchObject({ subject: i, amount: 2 });
    expect(t.taken[i]).toBe(WEAK_TAKEN);
    expect(weakPointsOf(world, i)).toEqual([SAC, SAC]);

    // A blow of 100 takes 150 while they are open: the first breaks.
    const body = { health: t.health[i] ?? 0 };
    const dealt = hitTarget(world, body, i, t.x[i] ?? 0, t.z[i] ?? 0, SAC / WEAK_TAKEN, {
      taken: t.taken[i] ?? 1,
    });
    t.health[i] = body.health;
    expect(dealt).toBe(SAC);
    step(world, still());
    expect(world.events.find((e) => e.type === 'weak_point_broken')).toMatchObject({ subject: i, amount: 0 });
    expect(findAttack(world, warned?.subject ?? -1)).toBeUndefined();
    expect(t.stunUntil[i]).toBe(world.step - 1 + WEAK_STUN - 1);
    expect(t.taken[i]).toBe(1);
    expect(weakPointsOf(world, i)).toEqual([]);
    // The maul never lands.
    const hits = collect(world, REAR, ['zone_hit']);
    expect(hits).toEqual([]);
  });

  it('shuts its weak points at the strike when none broke', () => {
    const world = bossWorld('shut');
    const { i } = atFoot(world);
    const t = world.hollow.table;
    inPhase(world, i, 0, 0.5);
    step(world, still());
    t.health[i] = (t.health[i] ?? 0) - 60;
    const hits = collect(world, REAR + 1, ['zone_hit', 'weak_point_broken']);
    expect(hits.map((e) => e.type)).toEqual(['zone_hit']);
    expect(t.taken[i]).toBe(1);
    expect(weakPointsOf(world, i)).toEqual([]);
  });

  it('is interrupted and stunned by Groundbreaker landing during a maul', () => {
    const world = bossWorld('groundbreaker');
    const { i } = atFoot(world);
    const t = world.hollow.table;
    inPhase(world, i, 0, 0.5);
    step(world, still());
    const warned = warnedOf(world);
    runSteps(world, 20, still);
    const hit = strikeBlow(world, {
      shape: circle(t.x[i] ?? 0, t.z[i] ?? 0, 4),
      damage: 120,
      knockback: 3,
      pushX: 0,
      pushZ: 0,
      stun: 60,
      interrupts: true,
      ref: 'test_groundbreaker',
    });
    expect(hit).toBe(1);
    // It struck while the weak points were open: it took the more.
    expect(t.health[i]).toBe(TEST_MAW.health * 0.5 - 120 * WEAK_TAKEN);
    expect(findAttack(world, warned?.subject ?? -1)).toBeUndefined();
    expect(t.stunUntil[i]).toBe(world.step + 60 - 1);
    const at = { x: t.x[i], z: t.z[i] };
    const seen = collect(world, 60, ['zone_hit', 'warned']);
    expect(seen).toEqual([]);
    // It never moved (its mass) and its weak points shut.
    expect({ x: t.x[i], z: t.z[i] }).toEqual(at);
    expect(weakPointsOf(world, i)).toEqual([]);
  });

  it('burrows below 30 % to where the Wayfarer stands, beyond its ring, and erupts there', () => {
    const world = bossWorld('burrow');
    // North up the road, clear of the feet and the walls.
    const i = place(world, TEST_MAW.id, world.colossus.x, world.colossus.z + 10);
    const t = world.hollow.table;
    inPhase(world, i, 1, 0.25);
    const w = world.wayfarer;
    w.x = t.x[i] ?? 0;
    w.z = (t.z[i] ?? 0) + BURROW_MIN + 4;
    step(world, still());
    expect(world.hollow.boss.phase[i]).toBe(1);
    const warned = warnedOf(world);
    expect(t.motion[i]).toBe(MOTION.leap);
    expect(warned?.amount).toBe(LEAP.warn);
    expect(warned?.shape).toMatchObject({ kind: 'circle', x: w.x, z: w.z, radius: LEAP.radius });
    const from = { x: t.x[i] ?? 0, z: t.z[i] ?? 0 };
    runSteps(world, LEAP.warn - LEAP_STEPS - 1, still);
    expect(t.z[i]).toBeCloseTo(from.z, 6);
    const hurt = collect(world, LEAP_STEPS + 1, ['wayfarer_hurt']);
    // It came up beside where they stood (the Wayfarer's body stops it at their edge) and the eruption hurt them.
    expect(Math.hypot((t.x[i] ?? 0) - from.x, (t.z[i] ?? 0) - from.z)).toBeGreaterThan(5);
    expect(Math.hypot((t.x[i] ?? 0) - w.x, (t.z[i] ?? 0) - w.z)).toBeLessThan(TEST_MAW.radius + LEAP.radius);
    expect(hurt.length).toBe(1);
  });

  it('hashes equal runs alike', () => {
    const play = () => {
      const world = bossWorld('hash');
      const { i } = atFoot(world);
      world.hollow.table.health[i] = TEST_MAW.health * 0.5;
      runSteps(world, 500, still);
      return hashWorld(world);
    };
    expect(play()).toBe(play());
  });
});
