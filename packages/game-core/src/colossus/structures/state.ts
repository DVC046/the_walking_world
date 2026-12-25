// The colossus's structures as state (docs/game/04-colossus.md#structures, docs/systems/colossus.md#structures): what
// the held upgrades build on its back's sockets, and the shots in flight. An upgrade's `structure` effect stands on the
// next free socket, in the order the upgrades were taken (`world.upgrades`, fixed from the map's start); one past the
// colossus's `structureSockets` stands nowhere. The defs are content; everything else is whole steps or world m.
import type { Structure } from '@ww/shared/schemas';
import type { Hasher } from '../../hash';
import type { World } from '../../world';

export interface StructureState {
  readonly def: Structure;
  /** The socket it stands on, from 0 (the client puts the attachment on the upgrade's `shows.sockets`). */
  readonly socket: number;
  /** Steps before it may fire again; 0 is ready. */
  cooldown: number;
  /** Shots so far. */
  fired: number;
}

/** A turret's shot: it flies at its target, a Hollow (its slot and serial), and hits it when it gets there. */
export interface ShotState {
  /** The structure that fired it (its index). */
  readonly from: number;
  readonly target: number;
  readonly serial: number;
  /** Where it is, in world m. */
  x: number;
  z: number;
  /** The step it was fired. */
  readonly firedAt: number;
}

export interface StructuresState {
  /** In socket order. */
  readonly list: StructureState[];
  /** In the order they were fired. */
  readonly shots: ShotState[];
}

/** What the structures are made from: the colossus, the content, the upgrades held. */
export type StructuresOwner = Pick<World, 'colossusDef' | 'content'> & {
  readonly upgrades: readonly string[];
};

/**
 * The structures the held upgrades build. A turret on socket k of n first fires k/n of its period late, so two
 * alternate. Throws when an upgrade or a structure it names is not in the content.
 */
export function createStructures(world: StructuresOwner): StructuresState {
  const list: StructureState[] = [];
  const sockets = world.colossusDef.structureSockets;
  for (const id of world.upgrades) {
    const upgrade = Object.hasOwn(world.content.upgrades, id) ? world.content.upgrades[id] : undefined;
    if (upgrade === undefined) throw new RangeError(`createStructures: no upgrade "${id}" in the content`);
    for (const effect of upgrade.effects) {
      if (effect.kind !== 'structure') continue;
      const def = Object.hasOwn(world.content.structures, effect.structure)
        ? world.content.structures[effect.structure]
        : undefined;
      if (def === undefined)
        throw new RangeError(`createStructures: no structure "${effect.structure}" in the content`);
      if (list.length >= sockets) continue;
      const socket = list.length;
      list.push({ def, socket, cooldown: Math.floor((def.action.every * socket) / sockets), fired: 0 });
    }
  }
  return { list, shots: [] };
}

/** Their part of the world's hash: nothing while none stands (a run without them hashes as it did before them). */
export function hashStructures(h: Hasher, s: StructuresState): void {
  if (s.list.length === 0 && s.shots.length === 0) return;
  h.u32(s.list.length);
  for (const t of s.list) h.str(t.def.id).int(t.socket).int(t.cooldown).int(t.fired);
  h.u32(s.shots.length);
  for (const p of s.shots) h.int(p.from).int(p.target).int(p.serial).f64(p.x).f64(p.z).int(p.firedAt);
}
