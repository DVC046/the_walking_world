// The sites' system (docs/systems/exploration.md#sites): in the `pickups` slot, after the damage. A guard spawns when
// the Wayfarer comes within `GUARD_APPROACH` of its site; holding `interact` within `INTERACT_RADIUS` of a site not yet
// found fills its channel (letting go keeps the progress, a hit on an interruptible channel restarts it); a full
// channel finds the site: `site_found`, then its rewards. Rules read the discovery's data, never an id (ADR 0013).
import { dcos, dsin } from '@ww/shared';
import { INTERACT_RADIUS } from '@ww/shared/schemas';
import { canEnter } from '../encounter/director';
import { addHollow, defOf } from '../hollow/table';
import { Button } from '../input';
import { emit, stream, type World } from '../world';
import type { SiteState } from './state';

/** The Wayfarer interacts with a site from this far from its centre, in m (its footprint: `SITE_BLOCK`). */
export { INTERACT_RADIUS };
/** A site's guard spawns when the Wayfarer comes this close to the site, in m: at the edge of the screen, before it can act. */
export const GUARD_APPROACH = 24;
/** Places round the guard's post tried when the post itself is taken. */
const GUARD_TRIES = 24;

function distance2(world: World, s: SiteState): number {
  const w = world.wayfarer;
  return (w.x - s.site.at.x) ** 2 + (w.z - s.site.at.z) ** 2;
}

/** Spawns the site's guard at its post (or round it), facing the site; false when no place will take it this step. */
function spawnGuard(world: World, s: SiteState): boolean {
  const t = world.hollow.table;
  const def = t.defs[s.guardKind];
  if (!def) return false;
  const post = s.site.post ?? s.site.at;
  const step = def.radius * 2 + 0.2;
  for (let k = 0; k < GUARD_TRIES; k++) {
    // A sunflower round the post: the k-th place at √k steps out, the golden angle apart.
    const rad = step * Math.sqrt(k);
    const a = k * 2.399963229728653;
    const x = post.x + dsin(a) * rad;
    const z = post.z + dcos(a) * rad;
    if (!canEnter(world, x, z, def.radius)) continue;
    const i = addHollow(t, s.guardKind, x, z, 0);
    if (i < 0) return false;
    s.guardSlot = i;
    s.guardSpawned = true;
    emit(world, 'hollow_spawned', x, z, { subject: i, ref: defOf(t, i).id });
    return true;
  }
  return false;
}

/** Whether a reward is rare: a once-per-profile site gives it only the first time (relics and memories). */
function isRare(world: World, reward: SiteState['def']['rewards'][number]): boolean {
  if (reward.kind === 'memory') return true;
  if (reward.kind !== 'resource') return false;
  const res = Object.hasOwn(world.content.resources, reward.resource)
    ? world.content.resources[reward.resource]
    : undefined;
  return res?.kind === 'relic';
}

/** The site is found: `site_found` at it (`subject` its map index, `ref` its discovery), then each reward in order. */
function findSite(world: World, s: SiteState): void {
  const state = world.sites;
  s.found = true;
  s.progress = s.def.channel;
  state.found.push(s.def.id);
  const { x, z } = s.site.at;
  emit(world, 'site_found', x, z, { subject: s.site.index, ref: s.def.id });
  const rng = stream(world, `site:${s.site.index}`);
  const skipRare = s.def.once === 'profile' && s.known;
  for (const reward of s.def.rewards) {
    if (skipRare && isRare(world, reward)) continue;
    switch (reward.kind) {
      case 'resource':
        s.gained.push({
          resource: reward.resource,
          amount: rng.int(reward.min, Math.max(reward.min, reward.max)),
        });
        break;
      case 'memory':
        if (!state.memories.includes(reward.memory)) state.memories.push(reward.memory);
        break;
      case 'boon_offer':
        state.boonOffers++;
        break;
      case 'heal': {
        const w = world.wayfarer;
        if (w.health > 0) w.health = Math.min(w.maxHealth, w.health + Math.round(w.maxHealth * reward.share));
        break;
      }
    }
  }
}

/** The site the Wayfarer can interact with now: the one it channels if still in reach, else the nearest in reach. */
function siteInReach(world: World): number {
  const list = world.sites.list;
  const r2 = INTERACT_RADIUS * INTERACT_RADIUS;
  const current = list[world.sites.channel];
  if (current && !current.found && distance2(world, current) <= r2) return world.sites.channel;
  let best = -1;
  let bestD2 = r2;
  for (let k = 0; k < list.length; k++) {
    const s = list[k];
    if (!s || s.found) continue;
    const d2 = distance2(world, s);
    if (d2 <= bestD2) {
      best = k;
      bestD2 = d2;
    }
  }
  return best;
}

/** The sites' part of a step. */
export function runSites(world: World): void {
  const state = world.sites;
  if (state.list.length === 0) return;
  const approach2 = GUARD_APPROACH * GUARD_APPROACH;
  const t = world.hollow.table;
  for (const s of state.list) {
    // A fallen guard frees its slot in the Hollow's step, before the director can take it again this step.
    if (s.guardSlot >= 0 && t.used[s.guardSlot] !== 1) s.guardSlot = -1;
    if (s.guardKind >= 0 && !s.guardSpawned && distance2(world, s) <= approach2) spawnGuard(world, s);
  }

  const w = world.wayfarer;
  const k = w.health > 0 ? siteInReach(world) : -1;
  state.channel = k;
  const s = state.list[k];
  if (!s) return;
  if (s.def.interruptible && w.hurtAt === world.step) {
    s.progress = 0;
    return;
  }
  if ((world.input.held & Button.interact) === 0) return;
  s.progress++;
  if (s.progress >= s.def.channel) findSite(world, s);
}
