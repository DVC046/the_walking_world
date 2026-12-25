// The effects held (ADR 0013, docs/systems/progression.md#the-effects): every effect of the upgrades held and of the
// boons held at their rank (a later rank replaces the earlier rank's list), gathered into one table of modifiers. A
// number's modifiers add up and multiply out: the value is (base + Σ add) × Π mul, whatever order they were taken in.
// `stats.ts` folds the table into the defs the systems read. `structure` is the structures' (colossus/structures/).
// No boon or upgrade id in code: the ids only travel from the data to the events.
import type { Boon, Effect, Upgrade } from '@ww/shared/schemas';

/** What a number's effects come to: the adds summed, the multipliers multiplied. */
export interface Mod {
  add: number;
  mul: number;
}

/** No effect on a number. */
export const NO_MOD: Readonly<Mod> = { add: 0, mul: 1 };

export type DashTrailEffect = Extract<Effect, { kind: 'dash_trail' }>;

/** The dash's burning line (Trail of Light): its numbers and the id of what gave it, for the events. */
export interface TrailEffect {
  readonly damage: number;
  readonly every: number;
  readonly lasts: number;
  readonly source: string;
}

export interface HeldEffects {
  /** By `modKey`: `wayfarer_stat:speed`, `colossus_stat:armour`, `skill_mod:dash:distance`, `support_mod:slam:radius`. */
  readonly mods: ReadonlyMap<string, Mod>;
  /** The dash's trail, the last one held; null for none. */
  readonly trail: TrailEffect | null;
}

/** The key of the number an effect changes; null for the effects that change no number (`dash_trail`, `structure`). */
export function modKey(effect: Effect): string | null {
  switch (effect.kind) {
    case 'wayfarer_stat':
    case 'colossus_stat':
      return `${effect.kind}:${effect.stat}`;
    case 'skill_mod':
      return `skill_mod:${effect.slot}:${effect.field}`;
    case 'support_mod':
      return `support_mod:${effect.action}:${effect.field}`;
    default:
      return null;
  }
}

/** The value of a number of `base` under the modifiers held for `key`. */
export function modded(mods: ReadonlyMap<string, Mod>, key: string, base: number): number {
  const m = mods.get(key) ?? NO_MOD;
  return (base + m.add) * m.mul;
}

/** The rank of a boon held: how often its id is in the list (`world.boons`). */
export function rankHeld(boons: readonly string[], id: string): number {
  let n = 0;
  for (const b of boons) if (b === id) n++;
  return n;
}

/** The effects of boon `def` at `rank` (a rank above its last counts as its last); none at rank 0. */
export function boonEffects(def: Boon, rank: number): readonly Effect[] {
  if (rank <= 0) return [];
  return def.ranks[Math.min(rank, def.ranks.length) - 1] ?? [];
}

interface Lookup {
  readonly boons: Readonly<Record<string, Boon>>;
  readonly upgrades: Readonly<Record<string, Upgrade>>;
}

/**
 * The effects of the upgrades and boons held, gathered: the upgrades in the order held, then each boon once, in the
 * order first taken, at the rank held. Ids the content lacks are skipped (the world refuses them at its start).
 */
export function heldEffects(
  content: Lookup,
  upgrades: readonly string[],
  boons: readonly string[],
): HeldEffects {
  const mods = new Map<string, Mod>();
  let trail: TrailEffect | null = null;
  const take = (effects: readonly Effect[], source: string) => {
    for (const e of effects) {
      if (e.kind === 'dash_trail') {
        trail = { damage: e.damage, every: e.every, lasts: e.lasts, source };
        continue;
      }
      const key = modKey(e);
      if (key === null || !('add' in e)) continue;
      const m = mods.get(key) ?? { add: 0, mul: 1 };
      m.add += e.add;
      m.mul *= e.mul;
      mods.set(key, m);
    }
  };
  for (const id of upgrades) {
    const def = Object.hasOwn(content.upgrades, id) ? content.upgrades[id] : undefined;
    if (def) take(def.effects, id);
  }
  const seen = new Set<string>();
  for (const id of boons) {
    if (seen.has(id)) continue;
    seen.add(id);
    const def = Object.hasOwn(content.boons, id) ? content.boons[id] : undefined;
    if (def) take(boonEffects(def, rankHeld(boons, id)), id);
  }
  return { mods, trail };
}
