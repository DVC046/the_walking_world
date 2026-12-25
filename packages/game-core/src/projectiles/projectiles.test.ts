// Projectiles (card M3.A2, docs/systems/combat.md#projectiles): a spit's projectile is stopped by a wall and by the
// colossus's feet (the legs take it), cut by a swing of the blade or Arc Burst, lost with its owner; whatever stops it,
// its warned circle never strikes. Test ids only.
import type { Attack } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { planAttack } from '../attack/plan';
import { circle } from '../attack/shape';
import { findAttack, startAttack } from '../attack/system';
import { testOptions } from '../fixtures';
import { HOLLOW_CONTENT, place, TEST_HUNTER } from '../hollow/fixtures';
import { NEUTRAL_FRAME } from '../input';
import { cellBlocks } from '../move/collide';
import { runSteps, step } from '../step';
import { createWorld, emit, type World } from '../world';
import { addSpit, PROJECTILE_END, runProjectiles } from './system';

const SPIT: Extract<Attack, { kind: 'spit' }> = {
  kind: 'spit',
  damage: 8,
  colossusDamage: 10,
  warn: 40,
  range: 14,
  speed: 9,
  radius: 0.8,
  projectile: 0.25,
  knockback: 0.8,
  cooldown: 120,
};
const still = () => NEUTRAL_FRAME;

function world(seed: string): World {
  const options = testOptions(seed);
  const w = createWorld({
    ...options,
    map: { ...options.map, encounter: 'test_quiet' },
    content: HOLLOW_CONTENT,
  });
  w.colossus.staggerUntil = 1e9;
  return w;
}

/** A spit from (x, z) at (tx, tz), carried by a projectile; the owner a hunter standing at (x, z). */
function spit(w: World, x: number, z: number, tx: number, tz: number): { attack: number; slot: number } {
  const owner = place(w, TEST_HUNTER.id, x, z);
  const spec = planAttack(SPIT, x, z, tx, tz, owner, TEST_HUNTER.id);
  const a = startAttack(w, spec);
  w.hollow.table.attack[owner] = a.id;
  return { attack: a.id, slot: addSpit(w, a, spec.warn - SPIT.warn, owner, x, z, SPIT.projectile) };
}

/** Runs until projectile `slot` ends; returns how, and whether its attack struck. */
function playOut(
  w: World,
  slot: number,
  attack: number,
): { how: number; struck: boolean; path: [number, number][] } {
  let how = -1;
  let struck = false;
  const path: [number, number][] = [];
  for (let s = 0; s < 400 && how < 0; s++) {
    step(w, still());
    for (const e of w.events) {
      if (e.type === 'projectile_ended' && e.subject === slot) how = e.amount ?? -1;
      if (e.type === 'struck' && e.subject === attack) struck = true;
    }
    if (w.projectiles.used[slot] === 1) path.push([w.projectiles.x[slot] ?? 0, w.projectiles.z[slot] ?? 0]);
  }
  step(w, still());
  for (const e of w.events) if (e.type === 'struck' && e.subject === attack) struck = true;
  return { how, struck, path };
}

describe('projectiles', () => {
  it('stop at a wall: none passes it, and the circle beyond never strikes', () => {
    const w = world('wall');
    w.wayfarer.x = 6;
    w.wayfarer.z = 21;
    // The ruin wall at z 16 (x 4–8) stands between.
    const { attack, slot } = spit(w, 6, 11, 6, 21);
    const { how, struck, path } = playOut(w, slot, attack);
    expect(how).toBe(PROJECTILE_END.wall);
    expect(struck).toBe(false);
    expect(findAttack(w, attack)).toBeUndefined();
    for (const [x, z] of path) {
      expect(z).toBeLessThan(16);
      expect(cellBlocks(w.map, Math.floor(x), Math.floor(z))).toBe(false);
    }
    expect(w.wayfarer.health).toBe(w.wayfarer.maxHealth);
  });

  it('are taken by a foot of the colossus: the legs are hit, the circle beyond never strikes', () => {
    const w = world('foot');
    // The front foot (the colossus stands) between the spitter north of it and the circle south of it.
    const foot = [...w.colossus.feet].sort((a, b) => b.z - a.z)[0] as { x: number; z: number };
    w.wayfarer.x = foot.x;
    w.wayfarer.z = foot.z + 20;
    const { attack, slot } = spit(w, foot.x, foot.z + 8, foot.x, foot.z - 3);
    let legs = 0;
    let how = -1;
    for (let s = 0; s < 300 && how < 0; s++) {
      step(w, still());
      for (const e of w.events) {
        if (e.type === 'projectile_ended' && e.subject === slot) how = e.amount ?? -1;
        if (e.type === 'zone_hit' && e.ref === 'legs') legs += e.amount ?? 0;
      }
    }
    expect(how).toBe(PROJECTILE_END.colossus);
    expect(legs).toBeGreaterThan(0);
    expect(findAttack(w, attack)).toBeUndefined();
    expect(w.wayfarer.health).toBe(w.wayfarer.maxHealth);
  });

  it('are cut by a swing that reaches them in flight, not before they leave', () => {
    const w = world('cut');
    w.wayfarer.x = 12;
    w.wayfarer.z = 26;
    const { attack, slot } = spit(w, 12, 38, 12, 26);
    const p = w.projectiles;
    // In the mouth, a swing does nothing.
    step(w, still());
    emit(w, 'swung', 12, 38, { shape: circle(12, 38, 2) });
    runProjectiles(w);
    expect(p.used[slot]).toBe(1);
    runSteps(w, SPIT.warn + 20, still);
    expect(p.used[slot]).toBe(1);
    emit(w, 'swung', w.wayfarer.x, w.wayfarer.z, { shape: circle(p.x[slot] ?? 0, p.z[slot] ?? 0, 0.1) });
    runProjectiles(w);
    expect(p.used[slot]).toBe(0);
    expect(w.events.some((e) => e.type === 'projectile_ended' && e.amount === PROJECTILE_END.cut)).toBe(true);
    expect(findAttack(w, attack)).toBeUndefined();
  });

  it('are cut by Arc Burst', () => {
    const w = world('burst');
    w.wayfarer.x = 12;
    w.wayfarer.z = 26;
    const { attack, slot } = spit(w, 12, 38, 12, 26);
    const a = findAttack(w, attack);
    // Press so the ring (3.5 m, a 6-step wind-up) strikes when the projectile is 2 m away.
    const landAt = a?.strikeAt ?? 0;
    const flight = landAt - (w.projectiles.launchAt[slot] ?? 0);
    const press = landAt - Math.ceil((2 / 12) * flight) - 7;
    runSteps(w, press - w.step, still);
    step(w, { ...NEUTRAL_FRAME, buttons: 2 });
    const { how, struck } = playOut(w, slot, attack);
    expect(how).toBe(PROJECTILE_END.cut);
    expect(struck).toBe(false);
    expect(w.wayfarer.health).toBe(w.wayfarer.maxHealth);
  });

  it('are lost with an owner that falls before they leave', () => {
    const w = world('lost');
    w.wayfarer.x = 12;
    w.wayfarer.z = 26;
    const { attack, slot } = spit(w, 12, 38, 12, 26);
    step(w, still());
    w.hollow.table.health[w.projectiles.owner[slot] ?? 0] = 0;
    const { how, struck } = playOut(w, slot, attack);
    expect(how).toBe(PROJECTILE_END.lost);
    expect(struck).toBe(false);
  });
});
