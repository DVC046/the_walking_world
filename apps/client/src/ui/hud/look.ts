// What the HUD shows, worked out from the projection and the screen (no DOM, no three): the zones' looks, how long the
// encounter's line stays, the colossus's distance band (docs/game/05-exploration.md#distance-bands), and where a marker
// sits at the screen's edge toward a point off screen (the compass, the ember chevrons).
import type { Projection, ZoneLook } from '../../game/projection';

/** Steps a zone glows red after a hit. */
export const ZONE_FLASH = 45;
/** Below this share of its integrity a zone reads worn (reddened) before it breaks. */
export const ZONE_WORN = 0.5;
/** Steps the encounter's line stays at the centre (it fades in its last half second, hud.css). */
export const LINE_STEPS = 240;
/** The HUD's projection is taken this often (ms) besides at once after an event it shows. */
export const HUD_EVERY_MS = 100;

export type ZoneState = 'whole' | 'worn' | 'broken';

export interface ZoneShown {
  state: ZoneState;
  /** Hit within `ZONE_FLASH` steps. */
  hit: boolean;
}

export function zoneShown(zone: ZoneLook, step: number): ZoneShown {
  const state: ZoneState = zone.broken
    ? 'broken'
    : zone.max > 0 && zone.integrity / zone.max < ZONE_WORN
      ? 'worn'
      : 'whole';
  return { state, hit: zone.hitAt >= 0 && step - zone.hitAt < ZONE_FLASH };
}

/** The encounter's line while it shows, else null. */
export function lineShown(p: Pick<Projection, 'line' | 'step'>): { key: string; at: number } | null {
  return p.line && p.step - p.line.at < LINE_STEPS ? p.line : null;
}

export type Band = 'wake' | 'explore' | 'far';

/** The band the Wayfarer stands in at `distance` m from the colossus, by its Wake (`colossi/*.json`). */
export function bandOf(distance: number, wake: { radius: number; far: number }): Band {
  if (distance <= wake.radius) return 'wake';
  return distance <= wake.far ? 'explore' : 'far';
}

/** A rectangle on the screen, in CSS px. */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface EdgePlace {
  /** The marker's centre, in px. */
  x: number;
  y: number;
  /** The way it points, in radians on the screen (0 right, π/2 down). */
  angle: number;
  /** The point lies inside the rectangle: the marker stands on it rather than at the edge. */
  inside: boolean;
}

/**
 * Places a marker `half` px from its centre to its edge toward the screen point (px, py): on the point when it lies
 * inside `rect` shrunk by `half`, else where the line from the rectangle's centre to the point leaves it.
 */
export function edgePlace(px: number, py: number, rect: Rect, half: number, out: EdgePlace): EdgePlace {
  const left = rect.left + half;
  const right = Math.max(left, rect.right - half);
  const top = rect.top + half;
  const bottom = Math.max(top, rect.bottom - half);
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  const dx = px - cx;
  const dy = py - cy;
  out.angle = Math.atan2(dy, dx);
  out.inside = px >= left && px <= right && py >= top && py <= bottom;
  if (out.inside) {
    out.x = px;
    out.y = py;
    return out;
  }
  let t = Number.POSITIVE_INFINITY;
  if (dx > 0) t = Math.min(t, (right - cx) / dx);
  if (dx < 0) t = Math.min(t, (left - cx) / dx);
  if (dy > 0) t = Math.min(t, (bottom - cy) / dy);
  if (dy < 0) t = Math.min(t, (top - cy) / dy);
  if (!Number.isFinite(t)) t = 0;
  out.x = cx + dx * t;
  out.y = cy + dy * t;
  return out;
}

/** Normalised device coordinates (−1 … 1, y up) to px on a screen `width` × `height`. */
export function toPixels(nx: number, ny: number, width: number, height: number): { x: number; y: number } {
  return { x: ((nx + 1) / 2) * width, y: ((1 - ny) / 2) * height };
}

/** Whether a point in normalised device coordinates is on the screen (`margin` inside its edges, in the same units). */
export function onScreen(nx: number, ny: number, ahead: boolean, margin = 0): boolean {
  const m = 1 - margin;
  return ahead && nx >= -m && nx <= m && ny >= -m && ny <= m;
}
