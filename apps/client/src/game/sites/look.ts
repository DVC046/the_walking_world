// The sites, the pickups and the discovery on screen, in numbers (card M2.C3, docs/systems/sites-screen.md): which way a
// site faces, what the Interact button offers and how full its ring is, the column of light, the site's clips, the
// gold burst, the discovery's lines. No three, no DOM: SiteActors.tsx, Pickups.tsx and the HUD read it.
import { INTERACT_RADIUS, type SiteState, type World } from '@ww/game-core';
import type { Vec2 } from '@ww/shared';

/** The column of light over a site: whole until found, then it sinks to nothing over this many steps. */
export const COLUMN_FADE = 90;
/** The gold burst on a find, in steps. */
export const BURST_STEPS = 48;
/** A site wakes (its `wake` or `open` clip) when the Wayfarer comes this near (m), or once its channel has begun. */
export const WAKE_NEAR = 7;
/** The reach's ring on the ground shows from this far (m), faint, and bright in reach. */
export const REACH_SHOWN = 10;
/** The discovery's card shows this many steps from the find. */
export const DISCOVERY_STEPS = 300;

/** The clip names a site's model may have for waking (the first found is played) and for being spent. */
export const WAKE_CLIPS = ['wake', 'open'] as const;
export const SPENT_CLIP = 'spent';

/**
 * The yaw that turns a model's front (+z) toward the route's nearest point (debt.md, M2.C3: the camera looks from the
 * south-west, so a site at yaw 0 would show its back). `route` is the polyline; a route of one point is faced as is.
 */
export function routeFacing(at: Vec2, route: readonly Vec2[]): number {
  let bx = route[0]?.x ?? at.x;
  let bz = route[0]?.z ?? at.z - 1;
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i + 1 < route.length; i++) {
    const a = route[i] as Vec2;
    const b = route[i + 1] as Vec2;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 0 ? Math.min(1, Math.max(0, ((at.x - a.x) * dx + (at.z - a.z) * dz) / len2)) : 0;
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const d2 = (px - at.x) ** 2 + (pz - at.z) ** 2;
    if (d2 < best) {
      best = d2;
      bx = px;
      bz = pz;
    }
  }
  const dx = bx - at.x;
  const dz = bz - at.z;
  return dx === 0 && dz === 0 ? 0 : Math.atan2(dx, dz);
}

/** What the Interact button offers now. */
export interface InteractPaint {
  /** A site in reach to channel, a relic lying in reach to take, or nothing (the button hides). */
  offered: 'site' | 'relic' | null;
  /** The channel so far, 0 to 1 (the ring filling); a relic is taken at once. */
  hold: number;
  /** The site's or the relic's name (a text key), for the button's label. */
  name: string | null;
}

export function makeInteractPaint(): InteractPaint {
  return { offered: null, hold: 0, name: null };
}

/** The Interact button as it shows now, into `out`: the simulation's site in reach first, else a relic lying near. */
export function interactPaint(world: World, out: InteractPaint): InteractPaint {
  out.offered = null;
  out.hold = 0;
  out.name = null;
  const w = world.wayfarer;
  if (world.ended || w.health <= 0) return out;
  const site = world.sites.list[world.sites.channel];
  if (site && !site.found) {
    out.offered = 'site';
    out.hold = Math.min(1, site.progress / Math.max(1, site.def.channel));
    out.name = site.def.name;
    return out;
  }
  const p = world.pickups;
  if (p.carrying >= 0) return out;
  const r2 = INTERACT_RADIUS * INTERACT_RADIUS;
  for (const lying of p.lying) {
    const res = p.resources[lying.res];
    if (!res?.carried) continue;
    if ((lying.x - w.x) ** 2 + (lying.z - w.z) ** 2 > r2) continue;
    out.offered = 'relic';
    out.name = res.name;
    return out;
  }
  return out;
}

/** The column's brightness, 0 to 1: whole until found (`foundAt` null), then sinking out over `COLUMN_FADE`. */
export function columnGlow(now: number, foundAt: number | null): number {
  if (foundAt === null) return 1;
  const k = (now - foundAt) / COLUMN_FADE;
  return k <= 0 ? 1 : k >= 1 ? 0 : (1 - k) * (1 - k);
}

/** The burst's phase, 0 to 1, while it runs after `foundAt` (null: not found); −1 when none runs. */
export function burstPhase(now: number, foundAt: number | null): number {
  if (foundAt === null) return -1;
  const k = (now - foundAt) / BURST_STEPS;
  return k >= 0 && k < 1 ? k : -1;
}

/** Which of its clips a site plays: at rest, woken (the Wayfarer near or channelling), or spent once found. */
export function siteMood(site: SiteState, wx: number, wz: number): 'rest' | 'wake' | 'spent' {
  if (site.found) return 'spent';
  if (site.progress > 0) return 'wake';
  const { x, z } = site.site.at;
  return (wx - x) ** 2 + (wz - z) ** 2 <= WAKE_NEAR * WAKE_NEAR ? 'wake' : 'rest';
}

/** The reach's ring round a site not yet found: 0 hidden, faint as the Wayfarer comes, 1 in reach. */
export function reachGlow(site: SiteState, wx: number, wz: number): number {
  if (site.found) return 0;
  const { x, z } = site.site.at;
  const d = Math.hypot(wx - x, wz - z);
  if (d <= INTERACT_RADIUS) return 1;
  if (d >= REACH_SHOWN) return 0;
  return 0.35 * (1 - (d - INTERACT_RADIUS) / (REACH_SHOWN - INTERACT_RADIUS));
}

/** A line of the discovery's card: a text key and its values. */
export interface RewardLine {
  key: string;
  values?: Record<string, string | number>;
  /** Values that are text keys themselves (a resource's or a memory's name), translated before they are put in. */
  names?: Record<string, string>;
}

/**
 * What a found site gave, as the card lists it: the resources rolled (`gained`), the memory (unless the profile knew the
 * site and it gives only its common rewards), a boon offer, health. In the discovery's order.
 */
export function rewardLines(site: SiteState, world: World): RewardLine[] {
  const lines: RewardLine[] = [];
  const skipRare = site.def.once === 'profile' && site.known;
  for (const reward of site.def.rewards) {
    switch (reward.kind) {
      case 'resource': {
        const gained = site.gained.find((g) => g.resource === reward.resource);
        const res = world.pickups.resources.find((r) => r.id === reward.resource);
        if (gained && res)
          lines.push({
            key: 'ui.discovery.resource',
            values: { amount: gained.amount },
            names: { name: res.name },
          });
        break;
      }
      case 'memory': {
        const memory = Object.hasOwn(world.content.memories, reward.memory)
          ? world.content.memories[reward.memory]
          : undefined;
        if (!skipRare && memory) lines.push({ key: 'ui.discovery.memory', names: { name: memory.name } });
        break;
      }
      case 'boon_offer':
        lines.push({ key: 'ui.discovery.boon' });
        break;
      case 'heal':
        lines.push({ key: 'ui.discovery.heal', values: { share: Math.round(reward.share * 100) } });
        break;
    }
  }
  return lines;
}
