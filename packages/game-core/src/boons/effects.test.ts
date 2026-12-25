// The game's boons and upgrades (M4.A2): each changes what its text says, the way it says, rank by rank (a table: one
// row per id in the data, so a new one without a row fails here). The primitives one by one: stats.test.ts.
import type { Boon, Upgrade } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { GAME_CONTENT, SAMPLE_START, sampleOptions } from '../golden/sample';
import { createWorld, type World } from '../world';
import { boonEffects, heldEffects, rankHeld } from './effects';

type Way = 'up' | 'down';
type Probe = readonly [(world: World) => number, Way];

const supportOf = (world: World, kind: 'slam' | 'pulse' | 'sweep') => {
  const s = world.supports.find((x) => x.def.action.kind === kind);
  if (!s) throw new Error(`no ${kind} on the colossus`);
  return s.def;
};
const slamRadius = (w: World) => {
  const a = supportOf(w, 'slam').action;
  return a.kind === 'slam' ? a.radius : Number.NaN;
};
const slamDamage = (w: World) => {
  const a = supportOf(w, 'slam').action;
  return a.kind === 'slam' ? a.damage : Number.NaN;
};
const pulseHeal = (w: World) => {
  const a = supportOf(w, 'pulse').action;
  return a.kind === 'pulse' ? a.heal : Number.NaN;
};

/** What each boon's text says it changes, the first probe the one its first rank must change. */
const BOONS: Record<string, readonly Probe[]> = {
  elite_hunter: [[(w) => w.stats.eliteDamage, 'up']], // More damage to elites and bosses.
  gatherer: [[(w) => w.wayfarerDef.pickupRadius, 'up']], // Pick things up from further away.
  heavy_hands: [[slamDamage, 'up']], // Groundbreaker hits harder.
  keen_edge: [[(w) => w.weapon.def.critChance, 'up']], // More critical hits.
  long_dash: [
    [(w) => w.skills.dash.action.distance, 'up'], // Dash further (II: and sooner).
    [(w) => w.skills.dash.cooldown, 'down'],
  ],
  quick_mark: [[(w) => w.skills.mark.cooldown, 'down']], // Guardian's Mark is ready sooner.
  quick_recovery: [[(w) => w.colossusDef.recovery, 'up']], // The colossus mends faster between fights.
  steady_pulse: [[pulseHeal, 'up']], // Resonance Pulse mends you more.
  stone_skin: [[(w) => w.colossusDef.armour, 'up']], // The colossus takes less damage.
  sturdy_cloak: [
    [(w) => w.wayfarerDef.health, 'up'], // More health.
    [(w) => w.wayfarer.maxHealth, 'up'],
  ],
  swift_strikes: [[(w) => w.weapon.def.attack.every, 'down']], // Your blade swings faster.
  trail_of_light: [[(w) => w.stats.trail?.damage ?? 0, 'up']], // Your dash leaves a line of light that burns.
  wide_arc: [[(w) => w.skills.burst.action.radius, 'up']], // A wider Arc Burst.
  wider_quake: [[slamRadius, 'up']], // Groundbreaker strikes a wider circle.
};

/** What each upgrade's hint says it changes. */
const UPGRADES: Record<string, readonly Probe[]> = {
  quake_fists: [
    [(w) => supportOf(w, 'slam').windup, 'down'], // Groundbreaker lands sooner
    [slamRadius, 'up'], // and wider still.
  ],
  stone_knuckles: [
    [slamRadius, 'up'], // Groundbreaker strikes wider
    [slamDamage, 'up'], // and harder.
  ],
  turret_mount: [[(w) => w.structures.list.length, 'up']], // a turret grows round it
  twin_turrets: [[(w) => w.structures.list.length, 'up']], // A second crystal grows beside the first.
};

const base = sampleOptions('effects', SAMPLE_START);
const worldWith = (boons: string[], upgrades: string[] = []) =>
  createWorld({ ...base, start: { ...SAMPLE_START, boons, upgrades } });

const better = (way: Way, now: number, before: number) => (way === 'up' ? now > before : now < before);
const notWorse = (way: Way, now: number, before: number) => (way === 'up' ? now >= before : now <= before);

/** Each step's world is better on the first probe at the first step, never worse on any, better on one each step. */
function expectSteps(name: string, probes: readonly Probe[], worlds: World[]): void {
  for (let k = 1; k < worlds.length; k++) {
    const before = worlds[k - 1] as World;
    const now = worlds[k] as World;
    const moved = probes.map(([probe, way]) => {
      const [a, b] = [probe(now), probe(before)];
      expect(notWorse(way, a, b), `${name} step ${k}: ${b} → ${a}, not ${way}`).toBe(true);
      return better(way, a, b);
    });
    expect(moved.some(Boolean), `${name} step ${k} changes nothing it says`).toBe(true);
    if (k === 1) expect(moved[0], `${name}'s first step does not change what its text says first`).toBe(true);
  }
}

/** The upgrades before `id` (its `requires`, back to rank 1), then `id`. */
function chain(id: string): string[] {
  const out: string[] = [];
  for (
    let u: Upgrade | undefined = GAME_CONTENT.upgrades[id];
    u;
    u = u.requires ? GAME_CONTENT.upgrades[u.requires] : undefined
  )
    out.unshift(u.id);
  return out;
}

describe("the game's boons", () => {
  it('each has a row', () => {
    expect(Object.keys(BOONS).sort()).toEqual(Object.keys(GAME_CONTENT.boons).sort());
  });

  it.each(Object.entries(BOONS))('%s changes what its text says, rank by rank', (id, probes) => {
    const boon = GAME_CONTENT.boons[id] as Boon;
    const worlds = [worldWith([])];
    for (let rank = 1; rank <= boon.ranks.length; rank++) worlds.push(worldWith(Array(rank).fill(id)));
    expectSteps(id, probes, worlds);
  });
});

describe("the game's upgrades", () => {
  it('each has a row', () => {
    expect(Object.keys(UPGRADES).sort()).toEqual(Object.keys(GAME_CONTENT.upgrades).sort());
  });

  it.each(Object.entries(UPGRADES))('%s changes what its hint says', (id, probes) => {
    const held = chain(id);
    expectSteps(id, probes, [worldWith([], held.slice(0, -1)), worldWith([], held)]);
  });
});

describe('the effects held', () => {
  it('count a boon once, at the rank held', () => {
    const held = ['sturdy_cloak', 'gatherer', 'sturdy_cloak'];
    expect(rankHeld(held, 'sturdy_cloak')).toBe(2);
    const cloak = GAME_CONTENT.boons.sturdy_cloak as Boon;
    expect(boonEffects(cloak, 2)).toEqual(cloak.ranks[1]);
    const mods = heldEffects(GAME_CONTENT, [], held).mods;
    expect(mods.get('wayfarer_stat:max_health')).toEqual({ add: 40, mul: 1 });
    expect(mods.get('wayfarer_stat:pickup_radius')).toEqual({ add: 0, mul: 1.4 });
  });
});
