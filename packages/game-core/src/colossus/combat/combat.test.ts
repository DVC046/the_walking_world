// The colossus's body (docs/game/04-colossus.md#statistics, #zones, #walking): footfalls strike the Hollow and push the
// Wayfarer (never through an invulnerable dash); stability wears to a stagger at the threshold, which stops the walk
// and the supports, then refills; broken legs slow the walk; quiet brings vitality, integrity and energy back.
import { describe, expect, it } from 'vitest';
import { type Blow, hitColossus, pushWayfarer } from '../../damage';
import { TEST_COLOSSUS } from '../../fixtures';
import { Button, NEUTRAL_FRAME } from '../../input';
import { runSteps, step } from '../../step';
import { eventsOf, posts, postWorld, press, TEST_LIGHT_POST } from './fixtures';
import { MEND_PER_SECOND, QUIET_STEPS, walkScale } from './state';

const blow = (amount: number, stability = 0): Blow => ({
  amount,
  x: 0,
  z: 0,
  knockback: 0,
  source: -1,
  stability,
});
const still = () => NEUTRAL_FRAME;

describe('footfalls', () => {
  it('strike the Hollow round the landing foot and push the Wayfarer, never hurting it', () => {
    const world = postWorld();
    const foot = world.colossus.feet[0];
    if (!foot?.air) throw new Error('the first foot starts in the air');
    const at = { x: foot.tx, z: foot.tz };
    const [near] = posts(world, [[at.x - 1.5, at.z]], TEST_LIGHT_POST.id);
    const [far] = posts(world, [[at.x - 3, at.z]]);
    const w = world.wayfarer;
    w.x = at.x + 1.6;
    w.z = at.z;
    let landed = false;
    while (!landed) {
      step(world, still());
      landed = eventsOf(world, 'footfall').some((e) => e.subject === 0);
    }
    const t = world.hollow.table;
    const f = TEST_COLOSSUS.footfall;
    expect(t.health[near ?? 0]).toBe(500 - f.damage);
    expect(t.knockSteps[near ?? 0]).toBeGreaterThan(0);
    expect(t.health[far ?? 0]).toBe(500);
    expect(eventsOf(world, 'hit').every((e) => e.ref === TEST_COLOSSUS.id)).toBe(true);
    expect(w.health).toBe(100);
    expect(w.knockSteps).toBeGreaterThan(0);
  });

  it('never push a Wayfarer whose invulnerable dash runs', () => {
    const world = postWorld();
    world.skills.dashLast = world.step + 2;
    pushWayfarer(world, world.wayfarer.x - 1, world.wayfarer.z, 2);
    expect(world.wayfarer.knockSteps).toBe(0);
    world.step += 3;
    pushWayfarer(world, world.wayfarer.x - 1, world.wayfarer.z, 2);
    expect(world.wayfarer.knockSteps).toBeGreaterThan(0);
  });
});

describe('the stagger', () => {
  it('comes at the threshold, stops the walk and the supports, then refills', () => {
    const world = postWorld();
    const c = world.colossus;
    hitColossus(world, blow(10, TEST_COLOSSUS.stability - 1));
    expect(c.stability).toBe(1);
    expect(eventsOf(world, 'staggered')).toHaveLength(0);
    hitColossus(world, blow(10, 1));
    expect(eventsOf(world, 'staggered')[0]).toMatchObject({ amount: TEST_COLOSSUS.staggerSteps });
    expect(c.staggerUntil).toBe(TEST_COLOSSUS.staggerSteps);
    // A blow during it wears nothing.
    hitColossus(world, blow(10, 50));
    expect(c.stability).toBe(0);

    const at = c.distance;
    step(world, press(Button.mark));
    expect(c.speed).toBe(0);
    expect(walkScale(world)).toBe(0);
    expect(eventsOf(world, 'support_failed')).toHaveLength(1);
    // Struck before step 0 runs: it stands through its last step, `staggerUntil`.
    runSteps(world, TEST_COLOSSUS.staggerSteps, still);
    expect(c.distance).toBe(at);
    step(world, still());
    expect(c.stability).toBe(c.maxStability);
    expect(c.staggerUntil).toBe(-1);
    runSteps(world, 30, still);
    expect(c.distance).toBeGreaterThan(at);
  });
});

describe('the zones', () => {
  it('broken legs slow the walk to their share', () => {
    const world = postWorld();
    hitColossus(world, blow(1000), 'legs');
    const legs = world.colossus.zones[0];
    expect(legs).toMatchObject({ zone: 'legs', broken: true });
    expect(walkScale(world)).toBe(0.6);
    runSteps(world, 120, still);
    expect(world.colossus.speed).toBeCloseTo(TEST_COLOSSUS.walkSpeed * 0.6, 9);
  });

  it('quiet brings vitality, integrity and energy back; a mended zone works again', () => {
    const world = postWorld();
    const c = world.colossus;
    c.energy = 0;
    hitColossus(world, blow(500), 'back');
    const back = c.zones.find((z) => z.zone === 'back');
    if (!back) throw new Error('no back');
    expect(back.broken).toBe(true);
    const vitality = c.vitality;
    runSteps(world, QUIET_STEPS, still);
    expect(c.vitality).toBe(vitality);
    expect(c.energy).toBeCloseTo((QUIET_STEPS * TEST_COLOSSUS.coreEnergy.regen) / 60, 6);
    runSteps(world, 60, still);
    expect(c.vitality).toBeCloseTo(vitality + TEST_COLOSSUS.recovery, 6);
    expect(back.integrity).toBeCloseTo(MEND_PER_SECOND, 6);
    back.integrity = back.maxIntegrity - 0.01;
    step(world, still());
    expect(back).toMatchObject({ integrity: back.maxIntegrity, broken: false });
  });
});
