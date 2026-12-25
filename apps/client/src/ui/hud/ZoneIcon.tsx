// The colossus's zones as small line icons on the HUD (docs/game/13-ui-ux.md#the-hud), on the kit's grid (24 px, a
// 1.75 px stroke, `currentColor`): each glyph is its part of the body; a broken zone carries a crack over it, so the
// state never rests on colour alone. The MVP's zones are legs, arms and back; the rest share a plain glyph.
import type { Zone } from '@ww/shared/schemas';
import { memo, type ReactNode } from 'react';

const GLYPHS: Partial<Record<Zone, ReactNode>> = {
  legs: (
    <>
      <path d="M8 4v12l-2 4h4l1-4V4" />
      <path d="M16 4v12l2 4h-4l-1-4V4" />
    </>
  ),
  arms: (
    <>
      <path d="M3 9h7l2 3-2 3H3" />
      <path d="M21 9h-7l-2 3 2 3h7" />
    </>
  ),
  back: (
    <>
      <path d="M4 19c0-8 3.5-13 8-13s8 5 8 13z" />
      <path d="M12 6v13" />
      <path d="M8 11.5h8" />
    </>
  ),
};

const PLAIN = <circle cx="12" cy="12" r="7" />;

const CRACK = <path className="ww-hud-crack" d="M13.5 2l-3 6.5 3.5 3-3.5 4.5 1.5 6" />;

export const ZoneIcon = memo(function ZoneIcon({
  zone,
  broken,
  size = 22,
}: {
  zone: Zone;
  broken: boolean;
  size?: number;
}) {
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
      {GLYPHS[zone] ?? PLAIN}
      {broken ? CRACK : null}
    </svg>
  );
});
