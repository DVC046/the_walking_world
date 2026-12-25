// The derived stats (docs/systems/progression.md#the-effects): the defs the systems read are the content's with the
// effects of the upgrades and boons held folded in (`boons/effects.ts`). They are folded when the world is made and
// again when a boon is taken (`applyStats`); the systems read `world.wayfarerDef`, `world.colossusDef`, the weapon's,
// the skills' and the supports' `def` as before, and `world.stats` for what no def holds. Nothing here is in the hash:
// it follows from the content and the boons and upgrades held, which are. No content id in code (ADR 0013).
import {
  type Colossus,
  MIN_WARNING_STEPS,
  type Skill,
  type Support,
  type Wayfarer,
  type Weapon,
} from '@ww/shared/schemas';
import { heldEffects, type Mod, modded, type TrailEffect } from './boons/effects';
import type { SkillOf } from './wayfarer/skills/state';
import type { WeaponTargets } from './wayfarer/weapon';
import type { Content, World, WorldStart } from './world';

/** What the effects change that no def holds. */
export interface Stats {
  /** The share of its blows the Wayfarer deals to elites and bosses (`elite_damage`): 1 without a boon. */
  readonly eliteDamage: number;
  /** The share of a Hollow's blow the Wayfarer takes (`damage_taken`), after the Wake's: 1 without one. */
  readonly damageTaken: number;
  /** The dash's burning line (`dash_trail`, `wayfarer/skills/trail.ts`); null for none. */
  readonly trail: TrailEffect | null;
}

/** The defs and stats the effects held come to. */
export interface Folded {
  readonly wayfarer: Wayfarer;
  readonly colossus: Colossus;
  readonly weapon: Weapon;
  readonly skills: {
    readonly dash: SkillOf<'dash'>;
    readonly burst: SkillOf<'burst'>;
    readonly mark: SkillOf<'mark'>;
  };
  /** In the colossus's `supports` order. */
  readonly supports: readonly Support[];
  readonly stats: Stats;
}

type Mods = ReadonlyMap<string, Mod>;

const whole = (v: number, min = 0) => Math.max(min, Math.round(v));
const atLeast0 = (v: number) => Math.max(v, 0);
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

function lookup<T>(table: Readonly<Record<string, T>>, id: string, kind: string): T {
  const value = Object.hasOwn(table, id) ? table[id] : undefined;
  if (value === undefined) throw new RangeError(`foldStats: no ${kind} "${id}" in the content`);
  return value;
}

function foldWayfarer(def: Wayfarer, m: Mods): Wayfarer {
  const s = (stat: string, base: number) => modded(m, `wayfarer_stat:${stat}`, base);
  return {
    ...def,
    health: whole(s('max_health', def.health), 1),
    speed: atLeast0(s('speed', def.speed)),
    pickupRadius: atLeast0(s('pickup_radius', def.pickupRadius)),
  };
}

/** `attack_speed` is swings a second: a rate × 1.15 swings every `every / 1.15` steps. */
function foldWeapon(def: Weapon, m: Mods): Weapon {
  const s = (stat: string, base: number) => modded(m, `wayfarer_stat:${stat}`, base);
  const rate = s('attack_speed', 1);
  const a = def.attack;
  return {
    ...def,
    attack: {
      ...a,
      damage: atLeast0(s('attack_damage', a.damage)),
      range: atLeast0(s('attack_range', a.range)),
      every: rate > 0 ? whole(a.every / rate, 1) : a.every,
    },
    critChance: clamp(s('crit_chance', def.critChance), 0, 1),
  };
}

function foldColossus(def: Colossus, m: Mods): Colossus {
  const s = (stat: string, base: number) => modded(m, `colossus_stat:${stat}`, base);
  return {
    ...def,
    vitality: whole(s('max_vitality', def.vitality), 1),
    armour: clamp(s('armour', def.armour), 0, 0.8),
    stability: whole(s('stability', def.stability), 1),
    recovery: atLeast0(s('recovery', def.recovery)),
    coreEnergy: {
      ...def.coreEnergy,
      max: whole(s('core_energy', def.coreEnergy.max), 1),
      regen: atLeast0(s('energy_regen', def.coreEnergy.regen)),
    },
    walkSpeed: atLeast0(s('walk_speed', def.walkSpeed)),
    // The bands grow outward: the Wake never reaches past `far`.
    wake: { ...def.wake, radius: clamp(s('wake_radius', def.wake.radius), 0, def.wake.far) },
    zones: def.zones.map((z) => ({ ...z, integrity: whole(s('zone_integrity', z.integrity), 1) })),
  };
}

/** A skill's `skill_mod`s; a field its action lacks changes nothing. */
function foldSkill<K extends Skill['slot']>(def: SkillOf<K>, m: Mods): SkillOf<K> {
  const f = (field: string, base: number) => modded(m, `skill_mod:${def.slot}:${field}`, base);
  const a: Skill['action'] = def.action;
  let action: Skill['action'];
  switch (a.kind) {
    case 'dash':
      action = { ...a, distance: atLeast0(f('distance', a.distance)) };
      break;
    case 'burst':
      action = {
        ...a,
        radius: atLeast0(f('radius', a.radius)),
        damage: atLeast0(f('damage', a.damage)),
        windup: whole(f('windup', a.windup)),
      };
      break;
    case 'mark':
      action = {
        ...a,
        response: {
          inWake: whole(f('response', a.response.inWake)),
          outside: whole(f('response', a.response.outside)),
        },
      };
      break;
  }
  return { ...def, cooldown: whole(f('cooldown', def.cooldown)), action } as SkillOf<K>;
}

/** A support's `support_mod`s by its action's kind; its wind-up never drops below the warning floor (07-fairness.md). */
function foldSupport(def: Support, m: Mods): Support {
  const f = (field: string, base: number) => modded(m, `support_mod:${def.action.kind}:${field}`, base);
  const a = def.action;
  let action: Support['action'];
  switch (a.kind) {
    case 'slam':
      action = { ...a, radius: atLeast0(f('radius', a.radius)), damage: atLeast0(f('damage', a.damage)) };
      break;
    case 'pulse':
      action = {
        ...a,
        radius: atLeast0(f('radius', a.radius)),
        damage: atLeast0(f('damage', a.damage)),
        heal: whole(f('heal', a.heal)),
      };
      break;
    case 'sweep':
      action = { ...a, damage: atLeast0(f('damage', a.damage)) };
      break;
  }
  return {
    ...def,
    cooldown: whole(f('cooldown', def.cooldown)),
    windup: whole(f('windup', def.windup), Math.min(MIN_WARNING_STEPS, def.windup)),
    action,
  };
}

/** The defs and stats of a Wayfarer and a colossus under the upgrades and boons held. Throws on content it lacks. */
export function foldStats(
  content: Content,
  start: Pick<WorldStart, 'wayfarer' | 'colossus'>,
  upgrades: readonly string[],
  boons: readonly string[],
): Folded {
  const held = heldEffects(content, upgrades, boons);
  const m = held.mods;
  const wayfarer = lookup(content.wayfarers, start.wayfarer, 'wayfarer');
  const colossus = lookup(content.colossi, start.colossus, 'colossus');
  const skill = <K extends Skill['slot']>(slot: K) =>
    foldSkill(lookup(content.skills, wayfarer.skills[slot], 'skill') as SkillOf<K>, m);
  return {
    wayfarer: foldWayfarer(wayfarer, m),
    colossus: foldColossus(colossus, m),
    weapon: foldWeapon(lookup(content.weapons, wayfarer.weapon, 'weapon'), m),
    skills: { dash: skill('dash'), burst: skill('burst'), mark: skill('mark') },
    supports: colossus.supports.map((id) => foldSupport(lookup(content.supports, id, 'support'), m)),
    stats: {
      eliteDamage: atLeast0(modded(m, 'wayfarer_stat:elite_damage', 1)),
      damageTaken: atLeast0(modded(m, 'wayfarer_stat:damage_taken', 1)),
      trail: held.trail,
    },
  };
}

/** Hands the folded defs to the systems that read them (no state changes). */
export function useFolded(world: World, f: Folded): void {
  world.wayfarerDef = f.wayfarer;
  world.colossusDef = f.colossus;
  world.weapon.def = f.weapon;
  world.skills.dash = f.skills.dash;
  world.skills.burst = f.skills.burst;
  world.skills.mark = f.skills.mark;
  world.supports.forEach((s, i) => {
    const def = f.supports[i];
    if (def) s.def = def;
  });
  world.stats = f.stats;
}

/** A maximum raised gives its gain at once; one lowered keeps what is left within it. */
function regrow(now: number, oldMax: number, newMax: number): number {
  return clamp(now + Math.max(newMax - oldMax, 0), 0, newMax);
}

/**
 * Folds the effects held again (a boon was taken: a later rank replaces the earlier) and brings the state to the new
 * defs: a raised maximum (health, vitality, energy, stability, a zone's integrity) gives its gain at once; a fallen
 * Wayfarer stays down. Nothing else that is under way changes (a rest running, a wind-up, a dash).
 */
export function applyStats(world: World): void {
  const f = foldStats(world.content, world.start, world.upgrades, world.boons);
  const w = world.wayfarer;
  if (w.health > 0) w.health = regrow(w.health, w.maxHealth, f.wayfarer.health);
  w.maxHealth = f.wayfarer.health;
  const c = world.colossus;
  c.vitality = regrow(c.vitality, c.maxVitality, f.colossus.vitality);
  c.maxVitality = f.colossus.vitality;
  c.energy = regrow(c.energy, c.maxEnergy, f.colossus.coreEnergy.max);
  c.maxEnergy = f.colossus.coreEnergy.max;
  c.stability = regrow(c.stability, c.maxStability, f.colossus.stability);
  c.maxStability = f.colossus.stability;
  c.zones.forEach((z, i) => {
    const max = f.colossus.zones[i]?.integrity ?? z.maxIntegrity;
    z.integrity = regrow(z.integrity, z.maxIntegrity, max);
    z.maxIntegrity = max;
  });
  useFolded(world, f);
}

/** The share of a blow body `i` takes from the Wayfarer: its own (a boss's weak points) × `eliteDamage` on an elite. */
export function wayfarerBlowTaken(world: World, targets: WeaponTargets, i: number): number {
  const own = targets.taken?.[i] ?? 1;
  return (targets.priority?.[i] ?? 0) > 0 ? own * world.stats.eliteDamage : own;
}
