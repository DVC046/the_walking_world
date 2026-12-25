// The in-house line icons (docs/game/compendium/ui-and-audio.md#icons): a 24 px grid, a 1.75 px
// stroke, round joins, `currentColor`. The set grows with the interface; what has no `icon` in its data (an upgrade,
// a zone, a site, a Hollow, a resource, an Archive section, a memory) finds its icon here, by its id or its kind.
import type { ArchiveSection } from '@ww/shared/rules/archive';
import type { Discovery, Enemy, Resource, Zone } from '@ww/shared/schemas';
import type { ReactNode } from 'react';

const ICONS = {
  // The Wayfarer's weapon and skills (docs/game/03-wayfarer.md)
  blade: (
    <>
      <path d="M5 19L17 7l2-3-3 2L4 18" />
      <path d="M7 14l3 3" />
    </>
  ),
  dash: (
    <>
      <path d="M13 6l6 6-6 6" />
      <path d="M4 9h7" />
      <path d="M3 12h9" />
      <path d="M4 15h7" />
    </>
  ),
  burst: (
    <>
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 4a8 8 0 0 1 8 8" />
      <path d="M12 20a8 8 0 0 1-8-8" />
      <path d="M20 12a8 8 0 0 1-8 8" />
      <path d="M4 12a8 8 0 0 1 8-8" />
    </>
  ),
  mark: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v5" />
      <path d="M12 17v5" />
      <path d="M2 12h5" />
      <path d="M17 12h5" />
    </>
  ),
  // The colossus and its supports (docs/game/04-colossus.md)
  colossus: (
    <>
      <path d="M4 20v-5l3-6h10l3 6v5" />
      <path d="M8 9V6h8v3" />
      <path d="M9 20v-4" />
      <path d="M15 20v-4" />
      <circle cx="12" cy="12.5" r="1.5" />
    </>
  ),
  slam: (
    <>
      <path d="M9 3h6v7H9z" />
      <path d="M12 10v4" />
      <path d="M4 20c2-3 14-3 16 0" />
      <path d="M6 15l-2-2" />
      <path d="M18 15l2-2" />
    </>
  ),
  pulse: (
    <>
      <path d="M3 12h4l2-5 3 10 3-7 2 2h4" />
    </>
  ),
  armour: (
    <>
      <path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" />
      <path d="M12 7v10" />
    </>
  ),
  recover: (
    <>
      <path d="M20 12a8 8 0 1 1-3-6.2" />
      <path d="M17 3v3h-3" />
      <path d="M12 9v6" />
      <path d="M9 12h6" />
    </>
  ),
  wake: (
    <>
      <circle cx="12" cy="12" r="8.5" strokeDasharray="3 2.4" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  // The colossus's zones (docs/game/04-colossus.md#zones)
  zone_head: (
    <>
      <path d="M6 21v-3l1-2V9a5 5 0 0 1 10 0v7l1 2v3" />
      <path d="M9.5 11.5H11" />
      <path d="M13 11.5h1.5" />
    </>
  ),
  zone_chest: (
    <>
      <path d="M4 8l4-3h8l4 3-2 6-2 6H8l-2-6z" />
      <path d="M12 5v15" />
      <path d="M6.5 12h11" />
    </>
  ),
  zone_arms: (
    <>
      <path d="M3 20l5-5" />
      <path d="M6 21l5-5" />
      <path d="M8 15l1-6 3-3h5l3 3v4l-3 3h-5z" />
      <path d="M12 9h5" />
    </>
  ),
  zone_back: (
    <>
      <path d="M3 19c2-6 6-9 9-9s7 3 9 9" />
      <path d="M9 11V7l3-3 3 3v4" />
    </>
  ),
  zone_legs: (
    <>
      <path d="M5 4h14" />
      <path d="M7 4v12" />
      <path d="M10 4v12" />
      <path d="M14 4v12" />
      <path d="M17 4v12" />
      <path d="M5 20l2-4h3l1 4z" />
      <path d="M13 20l1-4h3l2 4z" />
    </>
  ),
  zone_core: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7l3 5-3 5-3-5z" />
    </>
  ),
  // The colossus's upgrades, by id (docs/game/09-progression.md#colossus-development)
  stone_knuckles: (
    <>
      <path d="M6 8a1.5 1.5 0 0 1 3 0a1.5 1.5 0 0 1 3 0a1.5 1.5 0 0 1 3 0a1.5 1.5 0 0 1 3 0v8a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4z" />
      <path d="M6 12h12" />
    </>
  ),
  quake_fists: (
    <>
      <path d="M7 5a1.25 1.25 0 0 1 2.5 0a1.25 1.25 0 0 1 2.5 0a1.25 1.25 0 0 1 2.5 0a1.25 1.25 0 0 1 2.5 0v5a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3z" />
      <path d="M3 20h18" />
      <path d="M12 16v1.5l-1 2.5" />
      <path d="M6 16l2 2" />
      <path d="M18 16l-2 2" />
    </>
  ),
  turret_mount: (
    <>
      <path d="M3 19h18" />
      <path d="M5 19l2-5h10l2 5" />
      <circle cx="12" cy="9" r="2.5" />
      <path d="M12 11.5V14" />
    </>
  ),
  twin_turrets: (
    <>
      <path d="M8 4l2.5 6L8 17l-2.5-7z" />
      <path d="M16 4l2.5 6-2.5 7-2.5-7z" />
      <path d="M4 20h16" />
      <path d="M8 17v3" />
      <path d="M16 17v3" />
    </>
  ),
  // The Hollow in the Archive (docs/game/08-enemies.md)
  hollow: (
    <>
      <path d="M4 20c0-8 3.5-14 8-14s8 6 8 14l-3-2-2.5 2-2.5-2-2.5 2-2.5-2z" />
      <path d="M9.5 12l1.5 1" />
      <path d="M14.5 12L13 13" />
    </>
  ),
  boss: (
    <>
      <path d="M6 13a6 6 0 0 1 12 0v3l-2 4H8l-2-4z" />
      <path d="M7 9.5C5 8 4 6 4 3c2 1 4 3 5 5" />
      <path d="M17 9.5C19 8 20 6 20 3c-2 1-4 3-5 5" />
      <path d="M9 14h2" />
      <path d="M13 14h2" />
      <path d="M10 20v-2" />
      <path d="M14 20v-2" />
    </>
  ),
  // The sites' kinds (docs/game/05-exploration.md#sites)
  shrine: (
    <>
      <path d="M5 21V10a7 7 0 0 1 14 0v11" />
      <path d="M3 21h18" />
      <path d="M12 17c-1.5 0-2.5-1-2.5-2.3 0-1.7 2.5-3.2 2.5-4.7 0 1.5 2.5 3 2.5 4.7 0 1.3-1 2.3-2.5 2.3z" />
    </>
  ),
  workshop: (
    <>
      <path d="M3 8h15c0 2-1.5 3.5-4 4v4H9v-4c-3-.5-6-2-6-4z" />
      <path d="M6 20h12l-2-4H8z" />
    </>
  ),
  settlement: (
    <>
      <path d="M3 20v-8l5-4 5 4v8" />
      <path d="M13 20v-6l4-3 4 3v6" />
      <path d="M2 20h20" />
      <path d="M7 20v-4h2v4" />
    </>
  ),
  // The memories, by id (docs/game/02-story.md)
  the_keepers_hands: (
    <>
      <path d="M3 11c1 5 5 8 9 8s8-3 9-8" />
      <path d="M3 11l3 1" />
      <path d="M21 11l-3 1" />
      <path d="M12 19v-3" />
      <circle cx="12" cy="9" r="2.5" />
      <path d="M12 3v1.5" />
      <path d="M7.5 5l1 1" />
      <path d="M16.5 5l-1 1" />
    </>
  ),
  // The journey (docs/game/05-exploration.md, 09-progression.md)
  health: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  gather: (
    <>
      <circle cx="12" cy="12" r="2" />
      <path d="M12 3v4" />
      <path d="M12 17v4" />
      <path d="M3 12h4" />
      <path d="M17 12h4" />
      <path d="M10 5l2 2 2-2" />
      <path d="M10 19l2-2 2 2" />
    </>
  ),
  elite: (
    <>
      <path d="M4 17l2-9 4 4 2-6 2 6 4-4 2 9z" />
      <path d="M4 20h16" />
    </>
  ),
  fragment: <path d="M12 3l5 7-5 11-5-11z" />,
  ashstone: (
    <>
      <path d="M5 15l3-8 8-2 3 7-5 7z" />
      <path d="M9 11l4 1" />
    </>
  ),
  relic: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3" />
      <path d="M12 18v3" />
      <path d="M3 12h3" />
      <path d="M18 12h3" />
      <path d="M5.6 5.6l2.1 2.1" />
      <path d="M16.3 16.3l2.1 2.1" />
      <path d="M18.4 5.6l-2.1 2.1" />
      <path d="M7.7 16.3l-2.1 2.1" />
    </>
  ),
  discovery: (
    <>
      <path d="M12 3l2.2 6.8H21l-5.5 4 2.1 6.7L12 16.4l-5.6 4.1 2.1-6.7-5.5-4h6.8z" />
    </>
  ),
  memory: (
    <>
      <path d="M12 21a7 7 0 0 1-7-7c0-4 3-6 3-10 2 2 4 3 4 6 1-1 2-2 2-4 3 2 5 5 5 8a7 7 0 0 1-7 7z" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </>
  ),
  warning: (
    <>
      <path d="M12 4l9 16H3z" />
      <path d="M12 10v4" />
      <path d="M12 17v.1" />
    </>
  ),
  objective: (
    <>
      <path d="M6 21V4" />
      <path d="M6 4h11l-2 4 2 4H6" />
    </>
  ),
  archive: (
    <>
      <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
      <path d="M5 17a3 3 0 0 1 3-3h11" />
      <path d="M9 8h6" />
    </>
  ),
  expedition: (
    <>
      <path d="M3 20l6-12 4 6 3-4 5 10z" />
      <path d="M9 8V3l4 2-4 2" />
    </>
  ),
  // Actions
  play: <path d="M8 5l11 7-11 7z" />,
  pause: (
    <>
      <path d="M9 5v14" />
      <path d="M15 5v14" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9" />
      <path d="M19 7h1" />
      <circle cx="16" cy="7" r="2.5" />
      <path d="M4 17h1" />
      <path d="M11 17h9" />
      <circle cx="8" cy="17" r="2.5" />
    </>
  ),
  back: <path d="M15 5l-7 7 7 7" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6" />
      <path d="M12 7.5v.1" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

export function isIconName(name: string): name is IconName {
  return Object.hasOwn(ICONS, name);
}

/** Each zone of the colossus has its icon (the sanctuary's zones, an upgrade without its own). */
export const ZONE_ICONS = {
  head: 'zone_head',
  chest: 'zone_chest',
  arms: 'zone_arms',
  back: 'zone_back',
  legs: 'zone_legs',
  core: 'zone_core',
} as const satisfies Record<Zone, IconName>;

/** The Living Archive's sections, as its tabs show them (docs/game/09-progression.md#the-living-archive). */
export const ARCHIVE_ICONS = {
  colossus: 'colossus',
  creatures: 'hollow',
  bosses: 'boss',
  sites: 'discovery',
  resources: 'ashstone',
  memories: 'memory',
} as const satisfies Record<ArchiveSection, IconName>;

/** An upgrade's icon: its own (by id), else its zone's. */
export function upgradeIcon(upgrade: { id: string; zone: Zone }): IconName {
  return isIconName(upgrade.id) ? upgrade.id : ZONE_ICONS[upgrade.zone];
}

/** A site's icon: its kind's, else a discovery's. */
export function siteIcon(kind: Discovery['kind']): IconName {
  return isIconName(kind) ? kind : 'discovery';
}

/** A Hollow's icon: its own (by id), else its rank's (the elite's, the boss's), else the Hollow's. */
export function enemyIcon(id: string, rank: Enemy['rank'] | undefined): IconName {
  if (isIconName(id)) return id;
  if (rank === 'elite') return 'elite';
  return rank === 'boss' ? 'boss' : 'hollow';
}

/** A resource's icon: its own (ashstone), its kind's (a relic), else gathering's. */
export function resourceIcon(id: string, kind: Resource['kind'] | undefined): IconName {
  if (isIconName(id)) return id;
  return kind === 'relic' ? 'relic' : 'gather';
}

/** A memory's icon: its own (by id), else a memory's. */
export function memoryIcon(id: string): IconName {
  return isIconName(id) ? id : 'memory';
}

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="ww-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}
