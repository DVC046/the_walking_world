// Attachments on their bodies (docs/systems/assets.md#sockets-and-attachments): which built assets an
// attaching one goes on (an attachment on every colossus, a weapon on every character), whether each fits
// (`checkFit`), and the picture of the body with it on its sockets, for the sheet.
import {
  type BuiltAsset,
  checkFit,
  type FitBody,
  type FitPart,
  socketRotation,
  type Vec3,
} from '@ww/assetkit';
import type { AssetCategory } from '@ww/shared/rules/assets';
import { placePoint } from './pose';
import { Camera, type Tri, trianglesOf, VIEWS } from './raster';

/** The bodies each attaching category goes on. */
export const BODY_OF: Partial<Record<AssetCategory, AssetCategory>> = {
  attachment: 'colossus',
  weapon: 'character',
};

/** What a fit reads of a built asset (the pipeline keeps it with the cached build). */
export interface FitInfo extends FitBody, FitPart {
  category: AssetCategory;
}

export const fitInfo = ({ info }: BuiltAsset): FitInfo => ({
  id: info.id,
  category: info.category,
  size: info.size,
  sockets: info.sockets,
  ...(info.on && { on: info.on }),
  stats: { bounds: info.stats.bounds },
});

/** Every attaching asset against every body of its category: `<part> on <body>: <problem>`, one each. */
export function fitProblems(assets: readonly FitInfo[]): { id: string; error: string }[] {
  const found: { id: string; error: string }[] = [];
  for (const part of assets) {
    const body = BODY_OF[part.category];
    if (!body || !part.on) continue;
    for (const on of assets.filter((a) => a.category === body))
      for (const problem of checkFit(on, part)) found.push({ id: part.id, error: `on ${on.id}: ${problem}` });
  }
  return found;
}

/** The part's triangles where it sits on each of its sockets the body has, the body at rest. */
export function fittedTriangles(body: BuiltAsset, part: BuiltAsset): Tri[] {
  const own = trianglesOf(part.nodes);
  return (part.info.on ?? []).flatMap((name) => {
    const socket = body.info.sockets[name];
    if (!socket) return [];
    const rotation = socketRotation(socket.dir);
    return own.map((tri) => {
      const place = (p: Vec3) => placePoint(p, socket.at, { rotation });
      const zero = place([0, 0, 0]);
      const n = place(tri.normal);
      return {
        ...tri,
        p: tri.p.map(place) as Tri['p'],
        normal: [n[0] - zero[0], n[1] - zero[1], n[2] - zero[2]] as Vec3,
      };
    });
  });
}

/** Towards the eye at the game's angle (the camera's `forward` points back at it). */
const EYE = new Camera(VIEWS.game, [0, 0, 0], 1, 1, 1).forward;

/**
 * Where the picture looks and how far it reaches: round the sockets the part takes that face the game's
 * eye best (a fist's other side is hidden behind it), with room to spare.
 */
export function fitFrame(body: BuiltAsset, part: BuiltAsset): { target: Vec3; radius: number } {
  const sockets = (part.info.on ?? []).flatMap((name) => body.info.sockets[name] ?? []);
  const facing = (dir: Vec3) => dir[0] * EYE[0] + dir[1] * EYE[1] + dir[2] * EYE[2];
  const best = Math.max(...sockets.map((s) => facing(s.dir)));
  const points = sockets.filter((s) => facing(s.dir) > best - 0.05).map((s) => s.at);
  if (!points.length) {
    const [w, h, d] = body.info.size;
    return { target: [0, h / 2, 0], radius: 0.56 * Math.hypot(w, h, d) };
  }
  const target = [0, 1, 2].map(
    (k) => points.reduce((s, p) => s + (p[k] as number), 0) / points.length,
  ) as Vec3;
  const spread = Math.max(
    ...points.map((p) => Math.hypot(p[0] - target[0], p[1] - target[1], p[2] - target[2])),
  );
  return { target, radius: spread + Math.hypot(...part.info.size) + 1 };
}
