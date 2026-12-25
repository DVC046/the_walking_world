// The world's fingerprint (ADR 0002): equal runs have equal hashes, in the browser and in Node. Floats are
// hashed by their exact bits (little-endian, −0 as 0, every NaN as one NaN), so any drift shows. The content
// and the map are not hashed here: they are fixed for a run and fingerprinted where the log names them.
// A card that adds state adds it to `hashWorld`, in a stable order (never over an object's keys).
import { hashAttacks } from './attack/system';
import { hashResonator } from './boons/state';
import { hashSiege } from './colossus/obstacle';
import { hashStructures } from './colossus/structures/state';
import { hashSupports } from './colossus/supports/state';
import { hashWake } from './colossus/wake';
import { hashEncounter } from './encounter/director';
import { hashHollowState } from './hollow/state';
import { packFrame } from './input';
import { hashLessons } from './lessons/state';
import { hashObjective } from './objective/state';
import { hashPickups } from './pickups/state';
import { hashProjectiles } from './projectiles/table';
import { hashSites } from './sites/state';
import { hashRecall } from './wayfarer/recall';
import { hashSkills } from './wayfarer/skills/state';
import { hashWeapon } from './wayfarer/weapon';
import type { World } from './world';

const scratch = new DataView(new ArrayBuffer(8));

function rotl(x: number, r: number): number {
  return (x << r) | (x >>> (32 - r));
}

function fmix(h: number): number {
  let x = h;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
}

/** A 64-bit streaming hash over 32-bit words (two murmur-style lanes); not cryptographic. */
export class Hasher {
  private h1 = 0x9e3779b9;
  private h2 = 0x85ebca6b;
  private words = 0;

  u32(word: number): this {
    const w = word >>> 0;
    this.h1 = Math.imul(rotl(Math.imul(this.h1 ^ w, 0xcc9e2d51), 15), 0x1b873593);
    this.h2 = (Math.imul(rotl(this.h2 ^ w, 13), 5) + 0xe6546b64 + this.h1) | 0;
    this.words++;
    return this;
  }

  /** A whole number of up to 53 bits, as two words. */
  int(value: number): this {
    if (!Number.isSafeInteger(value)) return this.f64(value);
    const v = value < 0 ? -value : value;
    const low = v % 4294967296;
    return this.u32(value < 0 ? 1 : 0)
      .u32(low)
      .u32((v - low) / 4294967296);
  }

  f64(value: number): this {
    if (Number.isNaN(value)) return this.u32(0x7ff80000).u32(0);
    scratch.setFloat64(0, value === 0 ? 0 : value, true);
    return this.u32(scratch.getUint32(0, true)).u32(scratch.getUint32(4, true));
  }

  bool(value: boolean): this {
    return this.u32(value ? 1 : 0);
  }

  str(text: string): this {
    this.u32(text.length);
    for (let i = 0; i < text.length; i += 2) {
      this.u32(text.charCodeAt(i) | ((i + 1 < text.length ? text.charCodeAt(i + 1) : 0) << 16));
    }
    return this;
  }

  /** 16 hex characters. */
  digest(): string {
    const a = fmix((this.h1 ^ this.words) >>> 0);
    const b = fmix((this.h2 ^ a) >>> 0);
    return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
  }
}

/** The fingerprint of everything a run can change: equal seeds and frames give equal hashes. */
export function hashWorld(world: World): string {
  const h = new Hasher();
  h.int(world.rulesVersion).str(world.seed).str(world.map.id).int(world.step);

  const input = world.input;
  h.int(packFrame(input.frame)).u32(input.held).u32(input.pressed).u32(input.released);

  const w = world.wayfarer;
  h.f64(w.x).f64(w.z).f64(w.vx).f64(w.vz).f64(w.facing).f64(w.health).f64(w.maxHealth);
  h.int(w.mercyUntil).int(w.hurtAt).f64(w.kx).f64(w.kz).int(w.knockSteps);
  hashWake(h, world.wake);
  hashRecall(h, world.recall);

  const c = world.colossus;
  h.f64(c.x).f64(c.z).f64(c.heading).f64(c.distance).f64(c.speed).bool(c.arrived);
  h.u32(c.feet.length);
  for (const f of c.feet) h.f64(f.x).f64(f.z).f64(f.tx).f64(f.tz).bool(f.air);
  h.f64(c.vitality).f64(c.maxVitality).f64(c.energy).f64(c.maxEnergy);
  h.u32(c.zones.length);
  for (const z of c.zones) h.str(z.zone).f64(z.integrity).f64(z.maxIntegrity).bool(z.broken);
  h.f64(c.stability).f64(c.maxStability).int(c.staggerUntil).int(c.hurtAt);
  hashSupports(h, world.supports);
  hashStructures(h, world.structures);

  hashWeapon(h, world.weapon);
  hashSkills(h, world.skills);
  hashHollowState(h, world.hollow);
  hashEncounter(h, world.encounter);
  hashSiege(h, world.siege);
  hashAttacks(h, world);
  hashProjectiles(h, world.projectiles);

  h.u32(world.boons.length);
  for (const id of world.boons) h.str(id);
  h.u32(world.upgrades.length);
  for (const id of world.upgrades) h.str(id);
  hashSites(h, world.sites);
  hashPickups(h, world.pickups);
  hashObjective(h, world.objective);
  hashResonator(h, world.resonator);
  h.bool(world.ended);
  // A world without lessons adds nothing, so the runs before them keep their hashes.
  if (world.lessons.list.length > 0) hashLessons(h, world.lessons);

  // Streams by name, so the order they were first used in does not matter.
  const names = [...world.streams.keys()].sort();
  h.u32(names.length);
  for (const name of names) h.str(name).int(world.streams.get(name)?.draws ?? 0);

  return h.digest();
}
