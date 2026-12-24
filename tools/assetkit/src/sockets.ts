// Sockets and attachments (docs/systems/assets.md#sockets-and-attachments, ADR 0015). A socket is a named
// point of a model with a direction (where an attachment's +Y points, out of the surface), the node it
// moves with and, where something attaches, its room: the largest attachment it takes, [width, height
// along the direction, depth]. An attachment (or a weapon) names the sockets it goes `on`; `checkFit`
// holds a built attachment to a built body: each socket there, the attachment within its room, its origin
// on its base. The glb writes each socket as an empty named node turned from +Y to its direction (glb.ts).
import { CHARACTER_SOCKETS, COLOSSUS_SOCKETS } from '@ww/shared/rules/assets';
import type { Vec3 } from './kernel/vec';

/** A socket as a spec writes it: a bare point (pointing up, moving with the body, taking nothing), or all of it. */
export type SocketSpec =
  | Vec3
  | {
      /** Its point, in the asset's space at rest. */
      at: Vec3;
      /** Where an attachment's +Y points; any length but zero (default: up). */
      dir?: Vec3;
      /** The declared node it moves with (default: the body). */
      node?: string;
      /** [width, height along `dir`, depth]: the largest attachment it takes (default: none). */
      room?: Vec3;
    };

/** A socket as the kit keeps it: its direction of unit length. */
export interface Socket {
  at: Vec3;
  dir: Vec3;
  node?: string;
  room?: Vec3;
}

/** The categories that attach to another model's sockets; an attachment must name them. */
export const ATTACHING = ['attachment', 'weapon'] as const;
/** The most sockets one attachment goes on (the upgrades' `shows.sockets`). */
export const MAX_ON = 4;

const UP: Vec3 = [0, 1, 0];
const TOLERANCE = 1e-3;
const finite3 = (v: unknown): v is Vec3 =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
/** To a millionth: a socket's point and direction read back from the glb as they were written. */
export const keep = (v: Vec3): Vec3 => v.map((n) => Math.round(n * 1e6) / 1e6 + 0) as Vec3;

/**
 * The spec's sockets checked and filled in. The colossus's sockets (`COLOSSUS_SOCKETS`) and a character's
 * (`CHARACTER_SOCKETS`) carry the contract's attachments: they must say their direction.
 */
export function checkSockets(
  declared: Record<string, SocketSpec>,
  nodes: Record<string, Vec3>,
  category: string,
): { sockets: Record<string, Socket>; problems: string[] } {
  const sockets: Record<string, Socket> = {};
  const problems: string[] = [];
  const directed: readonly string[] =
    category === 'colossus' ? COLOSSUS_SOCKETS : category === 'character' ? CHARACTER_SOCKETS : [];
  for (const [name, spec] of Object.entries(declared)) {
    const full = Array.isArray(spec) ? { at: spec } : (spec ?? { at: undefined });
    if (!finite3(full.at)) {
      problems.push(`the socket '${name}' is not at a point [x, y, z]`);
      continue;
    }
    let dir = UP;
    if (full.dir === undefined) {
      if (directed.includes(name))
        problems.push(`the socket '${name}' carries the contract's attachments: say its direction`);
    } else {
      const l = finite3(full.dir) ? Math.hypot(...full.dir) : 0;
      if (l < 1e-6) problems.push(`the socket '${name}' points nowhere: its direction is not a vector`);
      else dir = keep(full.dir.map((n) => n / l) as Vec3);
    }
    if (full.node !== undefined && !(full.node in nodes))
      problems.push(`the socket '${name}' moves with '${full.node}', which is not a declared node`);
    if (full.room !== undefined && (!finite3(full.room) || full.room.some((n) => n <= 0)))
      problems.push(`the socket '${name}' has a room that is not three positive numbers in metres`);
    sockets[name] = {
      at: keep(full.at),
      dir,
      ...(full.node !== undefined && { node: full.node }),
      ...(full.room !== undefined && { room: [full.room[0], full.room[1], full.room[2]] }),
    };
  }
  return { sockets, problems };
}

/** What an asset may say of the sockets it goes on: one sentence per problem. */
export function checkOn(on: readonly string[] | undefined, category: string): string[] {
  const attaching = (ATTACHING as readonly string[]).includes(category);
  if (on === undefined)
    return category === 'attachment' ? ['an attachment names the sockets it goes on (`on`)'] : [];
  if (!attaching) return [`a ${category} goes on no socket: only ${ATTACHING.join(' and ')} name \`on\``];
  const problems: string[] = [];
  if (!Array.isArray(on) || on.length === 0 || on.length > MAX_ON)
    problems.push(`it goes on ${Array.isArray(on) ? on.length : 0} sockets, not 1 to ${MAX_ON}`);
  else {
    for (const name of on)
      if (typeof name !== 'string' || !/^[a-z][a-z0-9_]*$/.test(name))
        problems.push(`'${String(name)}' is not a socket's snake_case name`);
    const twice = on.filter((name, i) => on.indexOf(name) !== i);
    if (twice.length) problems.push(`it names the socket '${twice[0]}' twice`);
  }
  return problems;
}

/** The rotation (glTF quaternion [x, y, z, w]) that turns +Y onto `dir`, by the shortest arc. */
export function socketRotation(dir: Vec3): [number, number, number, number] {
  const [x, y, z] = dir;
  // Straight down: half a turn about +Z, so the front stays +Z.
  if (y < -1 + 1e-9) return [0, 0, 1, 0];
  const w = 1 + y;
  const l = Math.hypot(z, x, w);
  return [z / l, 0, -x / l, w / l].map((n) => n + 0) as [number, number, number, number];
}

/** Where a rotation turns +Y: a socket's direction read back from its node. */
export function directionOf([x, y, z, w]: readonly number[]): Vec3 {
  const q = [x, y, z, w] as [number, number, number, number];
  return keep([
    2 * (q[0] * q[1] - q[3] * q[2]),
    1 - 2 * (q[0] ** 2 + q[2] ** 2),
    2 * (q[1] * q[2] + q[3] * q[0]),
  ]);
}

/** The two sides of a fit: a built body (its sockets) and a built attachment (`on`, size, bounds). */
export interface FitBody {
  id: string;
  sockets: Record<string, Socket>;
}
export interface FitPart {
  id: string;
  size: Vec3;
  on?: string[];
  stats: { bounds: { min: Vec3; max: Vec3 } };
}

const m = (metres: number): string => `${Math.round(metres * 1000) / 1000} m`;

/** Does the attachment fit the body? One sentence per problem, empty when it does. */
export function checkFit(body: FitBody, part: FitPart): string[] {
  const problems: string[] = [];
  if (!part.on?.length) return [`${part.id} names no socket to go on`];
  for (const name of part.on) {
    const socket = body.sockets[name];
    if (!socket) {
      problems.push(`${body.id} has no socket '${name}'`);
      continue;
    }
    if (!socket.room) {
      problems.push(`the socket '${name}' of ${body.id} declares no room: it takes no attachment`);
      continue;
    }
    const over = [0, 1, 2].filter((k) => (part.size[k] as number) > (socket.room?.[k] as number) + TOLERANCE);
    if (over.length)
      problems.push(
        `it is ${part.size.map(m).join(' × ')}, more than the room of '${name}' on ${body.id}, ${socket.room.map(m).join(' × ')}`,
      );
  }
  // The origin is the point that sits on the socket: on the attachment's base, within its footprint.
  const { min, max } = part.stats.bounds;
  if (Math.abs(min[1]) > TOLERANCE)
    problems.push(
      `its base is at y = ${m(min[1])}: its origin, which sits on the socket, is not on its base`,
    );
  if (min[0] > TOLERANCE || max[0] < -TOLERANCE || min[2] > TOLERANCE || max[2] < -TOLERANCE)
    problems.push('its origin lies outside its footprint: it would hang off the socket');
  return problems;
}

/** An attachment the body refuses. */
export class AttachmentError extends Error {
  readonly problems: string[];

  constructor(body: string, part: string, problems: string[]) {
    super(`${part} on ${body}: ${problems.join('; ')}`);
    this.name = 'AttachmentError';
    this.problems = problems;
  }
}

/** `checkFit`, throwing an `AttachmentError` when the attachment does not fit. */
export function fitOn(body: FitBody, part: FitPart): void {
  const problems = checkFit(body, part);
  if (problems.length) throw new AttachmentError(body.id, part.id, problems);
}
