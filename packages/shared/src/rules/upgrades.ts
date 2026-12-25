// Buying an upgrade at the sanctuary (docs/game/09-progression.md#colossus-development): one rule for the host's
// `buyUpgrade` (M4.D3) and the sanctuary's Buy (M4.C2). An upgrade is bought once, rank by rank (a later rank needs the
// one before), and costs materials; a relic in its cost (the Crystal Lens) must have been carried home. Buying spends
// the whole cost, the relic with it. Rules read the data (its `requires`, `cost`, the resources' `kind`), never an id.
import type { Resource, Upgrade } from '../schemas';

/** Counts by resource id (the profile's `materials`). */
export type Counts = Readonly<Record<string, number>>;

/** Why an upgrade cannot be bought, in the order the rule asks. */
export type UpgradeRefusal =
  /** It is held already. */
  | { readonly reason: 'owned' }
  /** The rank before (`needs`) is not held. */
  | { readonly reason: 'rank'; readonly needs: string }
  /** A relic of its cost was never carried home; `missing` counts every short resource, relics and materials. */
  | { readonly reason: 'relic'; readonly missing: Counts }
  /** Materials are short (by `missing`, resource id → how many more). */
  | { readonly reason: 'materials'; readonly missing: Counts };

export type UpgradeVerdict = { readonly ok: true } | ({ readonly ok: false } & UpgradeRefusal);

/** What the rule reads of the resources: their kind, by id (the registry's `RESOURCES_BY_ID` fits). */
export type ResourceKinds = Readonly<Record<string, Pick<Resource, 'kind'>>>;

/** What a resource id stands at in `counts` (0 when absent). */
function have(counts: Counts, id: string): number {
  return Object.hasOwn(counts, id) ? (counts[id] ?? 0) : 0;
}

/**
 * Whether `upgrade` can be bought with `owned` (upgrade ids held) and `materials`: held already → `owned`; its rank
 * before missing → `rank`; something short → `relic` when a relic is among it, else `materials`.
 */
export function canBuyUpgrade(
  upgrade: Upgrade,
  owned: readonly string[],
  materials: Counts,
  resources: ResourceKinds,
): UpgradeVerdict {
  if (owned.includes(upgrade.id)) return { ok: false, reason: 'owned' };
  if (upgrade.requires !== undefined && !owned.includes(upgrade.requires))
    return { ok: false, reason: 'rank', needs: upgrade.requires };
  const missing: Record<string, number> = {};
  let relic = false;
  for (const id of Object.keys(upgrade.cost).sort()) {
    const short = (upgrade.cost[id] ?? 0) - have(materials, id);
    if (short <= 0) continue;
    missing[id] = short;
    if (Object.hasOwn(resources, id) && resources[id]?.kind === 'relic') relic = true;
  }
  if (Object.keys(missing).length === 0) return { ok: true };
  return { ok: false, reason: relic ? 'relic' : 'materials', missing };
}

/** What a purchase leaves: the upgrades held (the new one last) and the materials after its cost (none at 0). */
export interface Purchase {
  readonly owned: string[];
  readonly materials: Record<string, number>;
}

/** Buys `upgrade`: throws a RangeError naming the refusal when `canBuyUpgrade` says no. Changes neither argument. */
export function buyUpgrade(
  upgrade: Upgrade,
  owned: readonly string[],
  materials: Counts,
  resources: ResourceKinds,
): Purchase {
  const verdict = canBuyUpgrade(upgrade, owned, materials, resources);
  if (!verdict.ok) throw new RangeError(`buyUpgrade: ${upgrade.id} refused (${verdict.reason})`);
  const left: Record<string, number> = {};
  for (const id of Object.keys(materials).sort()) {
    const n = have(materials, id) - (Object.hasOwn(upgrade.cost, id) ? (upgrade.cost[id] ?? 0) : 0);
    if (n > 0) left[id] = n;
  }
  return { owned: [...owned, upgrade.id], materials: left };
}
