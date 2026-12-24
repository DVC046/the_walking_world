// The in-house line icons (docs/game/compendium/ui-and-audio.md#icons): a 24 px grid, a 1.75 px
// stroke, round joins, `currentColor`. The set grows with the interface.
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
