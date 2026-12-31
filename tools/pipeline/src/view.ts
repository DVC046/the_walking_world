// One view of an asset (docs/systems/assets.md#the-sheet), at rest or in a clip's pose; over it the
// floor's tile grid, the declared size as a dashed box, sockets as crosses and node pivots as squares.
// Colours come from the scene palette (looks.ts: one fact, one home). Ported from underkeep's pipeline.
import type { BuiltAsset, Vec3 } from '@ww/assetkit';
import { type Image, mix, type Rgb } from './image';
import type { SheetLooks } from './looks';
import type { Pose } from './pose';
import {
  Camera,
  drawLine,
  drawMarker,
  drawSolid,
  Frame,
  skinJoints,
  type Tri,
  trianglesOf,
  type ViewSpec,
} from './raster';

/** Light from above, a little to the left and towards the camera: the right side stays in shade. */
const LIGHT: Vec3 = (() => {
  const v: Vec3 = [-0.3, 1, 0.5];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();
const SUPERSAMPLE = 2;

export type ViewMode = 'solid' | 'wire';

/** A facet's colour in that light; the glow slots lit by `glow` (0 dark, 1 full). */
export function shadeOf(tri: Tri, looks: SheetLooks, glow = 1): Rgb {
  const look = looks.slots[tri.slot];
  const g = look.emissive?.glow ? glow : 1;
  const lit =
    0.38 + 0.62 * Math.max(0, tri.normal[0] * LIGHT[0] + tri.normal[1] * LIGHT[1] + tri.normal[2] * LIGHT[2]);
  const shade = look.shade ?? 1;
  const color = mix(0, tri.color ?? look.color, lit * (shade + (1 - shade) * g));
  if (!look.emissive) return color;
  return mix(color, look.emissive.color, Math.min(0.6, look.emissive.strength * 0.3) * g);
}

export interface ViewState {
  /** Where a clip puts the nodes (default: at rest). */
  pose?: Pose;
  /** Which variant (default the first). */
  variant?: number;
  /** How far the glow slots are lit (default 1, so that a sheet shows where they are). */
  glow?: number;
}

/** One view of the asset, `px` square, drawn at twice the size and filtered down. */
export function renderView(
  built: BuiltAsset,
  view: ViewSpec,
  px: number,
  looks: SheetLooks,
  mode: ViewMode = 'solid',
  overlays = true,
  state: ViewState = {},
): Image {
  const [w, h, d] = built.info.size;
  // The declared box stands on the floor (ASSET_CONTRACT): y from `y0` to `y0 + h`.
  const y0 = 0;
  const radius = Math.max(0.3, 0.5 * Math.hypot(w, h, d) * 1.12);
  const n = px * SUPERSAMPLE;
  const frame = new Frame(new Camera(view, [0, y0 + h / 2, 0], radius, n, n), looks.ui.panel);
  const { ui } = looks;
  const s = SUPERSAMPLE;

  if (overlays) {
    // The floor: quarter-metre lines, the tile edges (a tile is 1 m, centred on the origin) stronger.
    const half = Math.ceil((Math.max(w, d) / 2 + 0.25) * 4) / 4;
    for (let k = -half; k <= half + 1e-9; k += 0.25) {
      const edge = Math.abs((((k + 0.5) % 1) + 1) % 1) < 1e-6;
      const style = { alpha: edge ? 0.9 : 0.4, width: s };
      drawLine(frame, [k, 0, -half], [k, 0, half], ui.grid, style);
      drawLine(frame, [-half, 0, k], [half, 0, k], ui.grid, style);
    }
  }
  const nodes = built.variants[state.variant ?? 0];
  if (!nodes) throw new Error(`${built.info.id} has no variant ${state.variant}`);
  const tris = trianglesOf(nodes, state.pose, built.texture, skinJoints(built.info.nodes));
  drawSolid(frame, tris, (tri) => {
    const color = shadeOf(tri, looks, state.glow);
    return mode === 'wire' ? mix(ui.panel, color, 0.35) : color;
  });
  if (mode === 'wire')
    for (const tri of tris)
      for (let k = 0; k < 3; k++)
        drawLine(frame, tri.p[k] as Vec3, tri.p[(k + 1) % 3] as Vec3, ui.text, {
          width: s,
          occlude: true,
          bias: radius * 0.01,
        });
  if (overlays) {
    const x = w / 2;
    const z = d / 2;
    const corners: Vec3[] = [
      [-x, 0, -z],
      [x, 0, -z],
      [x, 0, z],
      [-x, 0, z],
    ];
    for (let k = 0; k < 4; k++) {
      const a = corners[k] as Vec3;
      const b = corners[(k + 1) % 4] as Vec3;
      const style = { alpha: 0.85, width: s, dash: 6 * s };
      const top = (p: Vec3): Vec3 => [p[0], y0 + h, p[2]];
      const bottom = (p: Vec3): Vec3 => [p[0], y0, p[2]];
      drawLine(frame, bottom(a), bottom(b), ui.size, style);
      drawLine(frame, top(a), top(b), ui.size, style);
      drawLine(frame, bottom(a), top(a), ui.size, style);
    }
    for (const { at } of Object.values(built.info.sockets)) drawMarker(frame, at, ui.socket, 'cross', 6 * s);
    for (const at of Object.values(built.info.nodes)) drawMarker(frame, at, ui.pivot, 'square', 5 * s);
  }
  return frame.img.downsample(SUPERSAMPLE);
}

/** Triangles from elsewhere (a body with its attachments) seen from `view` round `target`, `px` square, bare. */
export function renderTriangles(
  tris: readonly Tri[],
  view: ViewSpec,
  target: Vec3,
  radius: number,
  px: number,
  looks: SheetLooks,
): Image {
  const n = px * SUPERSAMPLE;
  const frame = new Frame(new Camera(view, target, radius, n, n), looks.ui.panel);
  drawSolid(frame, tris, (tri) => shadeOf(tri, looks));
  return frame.img.downsample(SUPERSAMPLE);
}
