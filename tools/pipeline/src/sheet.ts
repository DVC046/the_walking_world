// `pnpm asset <id>`: one review sheet (docs/systems/assets.md#the-sheet). The game view at the game's
// angle, the front, a wireframe and the numbers against the budget, with a 64 px thumbnail, then every
// clip's moments in black and white (states.ts), and every variant at the game's angle. The views
// themselves: view.ts. Ported from underkeep's pipeline.
import type { BuiltAsset, Vec3 } from '@ww/assetkit';
import { budgetOf } from '@ww/assetkit';
import { ADVANCE, drawText, wrap } from './font';
import { Image, type Rgb } from './image';
import type { SheetLooks } from './looks';
import { VIEWS, type ViewSpec } from './raster';
import { drawStates, statesHeight } from './states';
import { renderView, type ViewMode } from './view';

export interface SheetData {
  built: BuiltAsset;
  /** The glb's size and hash, when it was written. */
  glb?: { bytes: number; hash: string };
}

const PANEL = 480;
const GAP = 8;
const HEADER = 40;
const fmt = (n: number) => String(Math.round(n * 1000) / 1000);
const pct = (part: number, whole: number) => `${Math.round((100 * part) / whole)}%`;
const point = (v: Vec3) => `[${v.map(fmt).join(', ')}]`;

/** The numbers: each line its colour. */
function numbers(data: SheetData, looks: SheetLooks): { text: string; color: Rgb }[] {
  const { info, problems } = data.built;
  const { stats, size } = info;
  const budget = budgetOf(info.category, info.detailed);
  const { ui } = looks;
  const over = (a: number, b: number) => (a > b ? ui.problem : ui.text);
  const extent = stats.bounds.max.map((v, k) => v - (stats.bounds.min[k] as number)) as Vec3;
  const lines: { text: string; color: Rgb }[] = [
    { text: `category ${info.category}${info.detailed ? ', detailed' : ''}`, color: ui.text },
    {
      text: `triangles ${stats.triangles} / ${budget.triangles}  ${pct(stats.triangles, budget.triangles)}`,
      color: over(stats.triangles, budget.triangles),
    },
    {
      text: `slots ${stats.materials} / ${budget.materials}`,
      color: over(stats.materials, budget.materials),
    },
    ...wrap(info.slots.join(' '), 36).map((text) => ({ text: `  ${text}`, color: ui.label })),
    { text: `draws ${stats.draws} · vertices ${stats.vertices}`, color: ui.text },
    ...(info.variants > 1 ? [{ text: `variants ${info.variants}`, color: ui.text }] : []),
    { text: `size ${size.map(fmt).join(' × ')} m`, color: ui.size },
    { text: `fills ${extent.map((v, k) => pct(v, size[k] as number)).join(' × ')}`, color: ui.text },
  ];
  for (const [name, at] of Object.entries(info.nodes))
    lines.push({ text: `node ${name} ${point(at)}`, color: ui.pivot });
  for (const [name, { at, dir, node, room }] of Object.entries(info.sockets)) {
    lines.push({ text: `socket ${name} ${point(at)}${node ? ` on ${node}` : ''}`, color: ui.socket });
    lines.push({
      text: `  dir ${point(dir)}${room ? ` room ${room.map(fmt).join('x')}` : ''}`,
      color: ui.socket,
    });
  }
  if (info.on) lines.push({ text: `goes on ${info.on.join(' ')}`, color: ui.socket });
  for (const [node, { kind, period }] of Object.entries(info.motion))
    lines.push({ text: `motion ${node} ${kind} ${fmt(period)} s`, color: ui.pivot });
  if (info.clips.length)
    for (const text of wrap(`clips ${info.clips.join(' ')}`, 36)) lines.push({ text, color: ui.label });
  if (data.glb)
    lines.push({ text: `glb ${(data.glb.bytes / 1024).toFixed(1)} kb #${data.glb.hash}`, color: ui.label });
  if (problems.length === 0) lines.push({ text: 'contract and budget: ok', color: ui.ok });
  for (const problem of problems)
    for (const text of wrap(`! ${problem}`, 36)) lines.push({ text, color: ui.problem });
  return lines;
}

const VARIANT_PX = 144;

/** The other variants' strip: each at the game's angle (0 without variants). */
const variantsHeight = (built: BuiltAsset): number =>
  built.variants.length > 1 ? 2 * GAP + 20 + VARIANT_PX : 0;

function drawVariants(built: BuiltAsset, looks: SheetLooks, width: number): Image {
  const strip = new Image(width, variantsHeight(built), looks.ui.panel);
  drawText(strip, GAP, GAP, `variants: ${built.variants.length}`, looks.ui.label, 2);
  built.variants.forEach((_, variant) => {
    const x = GAP + variant * (VARIANT_PX + GAP);
    strip.blit(renderView(built, VIEWS.game, VARIANT_PX, looks, 'solid', true, { variant }), x, GAP + 20);
    drawText(strip, x + 6, GAP + 26, `#${variant}`, looks.ui.text, 2);
  });
  return strip;
}

/**
 * The whole sheet: game view and front above, wireframe and the numbers below, then the other variants
 * and the clips' moments.
 */
export function drawSheet(data: SheetData, looks: SheetLooks): Image {
  const { ui } = looks;
  const views = HEADER + 2 * PANEL + 3 * GAP;
  const variants = variantsHeight(data.built);
  const states = statesHeight(data.built);
  const below = (variants ? variants + GAP : 0) + (states ? states + GAP : 0);
  const sheet = new Image(2 * PANEL + 3 * GAP, views + below, ui.background);
  const { info } = data.built;
  drawText(sheet, GAP + 4, 10, info.id, ui.text, 3);
  const tag = `asset sheet · ${info.category}`;
  drawText(sheet, sheet.width - GAP - 4 - tag.length * ADVANCE * 2, 14, tag, ui.label, 2);

  const panels: [number, number, ViewSpec, ViewMode, string][] = [
    [0, 0, VIEWS.game, 'solid', VIEWS.game.label],
    [1, 0, VIEWS.front, 'solid', VIEWS.front.label],
    [0, 1, VIEWS.game, 'wire', `wireframe: ${info.stats.triangles} triangles`],
  ];
  const at = (col: number, row: number) => [GAP + col * (PANEL + GAP), HEADER + GAP + row * (PANEL + GAP)];
  for (const [col, row, view, mode, label] of panels) {
    const [x, y] = at(col, row) as [number, number];
    sheet.blit(renderView(data.built, view, PANEL, looks, mode), x, y);
    drawText(sheet, x + 8, y + 8, label, ui.label, 2);
  }

  const [x, y] = at(1, 1) as [number, number];
  sheet.fill(ui.panel, x, y, PANEL, PANEL);
  drawText(sheet, x + 12, y + 12, 'numbers', ui.label, 2);
  let ty = y + 44;
  for (const line of numbers(data, looks)) {
    if (ty > y + PANEL - 96) break;
    drawText(sheet, x + 12, ty, line.text, line.color, 2);
    ty += 22;
  }
  // How it reads at game distance: 64 px, no overlays.
  const thumb = renderView(data.built, VIEWS.game, 64, looks, 'solid', false);
  sheet.blit(thumb, x + PANEL - 64 - 12, y + PANEL - 64 - 12);
  drawText(sheet, x + PANEL - 64 - 12 - 7 * ADVANCE * 2, y + PANEL - 12 - 14, '64 px:', ui.label, 2);
  if (variants) sheet.blit(drawVariants(data.built, looks, 2 * PANEL + GAP), GAP, views);
  if (states)
    sheet.blit(drawStates(data.built, looks, 2 * PANEL + GAP), GAP, views + (variants ? variants + GAP : 0));
  return sheet;
}
