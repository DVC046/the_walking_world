// The player's side of the content (golden rule 1): the Wayfarer, its weapon and three skills; the colossus,
// its supports, structures and upgrades; the boons of a journey and the effects they share. The Hollow are in
// hollow.ts, the world in world.ts, the units and fairness floors in units.ts.
import { z } from 'zod';
import { ContentId, TextKey } from './common';
import { bigDamage, MIN_WARNING_STEPS, metres, multiplier, named, share, steps } from './units';

export const Rarity = z.enum(['common', 'uncommon', 'rare']);
export type Rarity = z.infer<typeof Rarity>;

/** The colossus's body zones (docs/game/04-colossus.md#zones). The MVP gives function to legs, arms, back and core. */
export const Zone = z.enum(['head', 'chest', 'arms', 'back', 'legs', 'core']);
export type Zone = z.infer<typeof Zone>;

/** The three skill slots, always in this order on screen (docs/game/03-wayfarer.md#skills). */
export const SkillSlot = z.enum(['dash', 'burst', 'mark']);
export type SkillSlot = z.infer<typeof SkillSlot>;

/** Numbers of the Wayfarer that boons and upgrades may change. */
export const WayfarerStat = z.enum([
  'max_health',
  'speed',
  'attack_speed',
  'attack_damage',
  'attack_range',
  'crit_chance',
  'pickup_radius',
  'elite_damage',
  'damage_taken',
]);
export type WayfarerStat = z.infer<typeof WayfarerStat>;

/** Numbers of the colossus that boons and upgrades may change. */
export const ColossusStat = z.enum([
  'max_vitality',
  'armour',
  'stability',
  'recovery',
  'core_energy',
  'energy_regen',
  'walk_speed',
  'wake_radius',
  'zone_integrity',
]);
export type ColossusStat = z.infer<typeof ColossusStat>;

/** The fields a `skill_mod` or a `support_mod` may change. */
export const ActionField = z.enum([
  'cooldown',
  'radius',
  'damage',
  'distance',
  'windup',
  'response',
  'heal',
  'count',
]);
export type ActionField = z.infer<typeof ActionField>;

/**
 * What a boon or an upgrade does, as primitives the simulation knows (ADR 0013): rules match the
 * `kind`, never an id. A new behaviour is a new kind here and one system in game-core.
 */
export const Effect = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('wayfarer_stat'),
      stat: WayfarerStat,
      add: z.number().default(0),
      mul: multiplier.default(1),
    })
    .strict(),
  z
    .object({
      kind: z.literal('colossus_stat'),
      stat: ColossusStat,
      add: z.number().default(0),
      mul: multiplier.default(1),
    })
    .strict(),
  z
    .object({
      kind: z.literal('skill_mod'),
      slot: SkillSlot,
      field: ActionField,
      add: z.number().default(0),
      mul: multiplier.default(1),
    })
    .strict(),
  z
    .object({
      kind: z.literal('support_mod'),
      /** The support's action kind (`slam`, `pulse`, `sweep`), never its id. */
      action: z.enum(['slam', 'pulse', 'sweep']),
      field: ActionField,
      add: z.number().default(0),
      mul: multiplier.default(1),
    })
    .strict(),
  /** The dash leaves a line of light that hurts the Hollow (Trail of Light). */
  z.object({ kind: z.literal('dash_trail'), damage: bigDamage, every: steps, lasts: steps }).strict(),
  /** A structure stands on a back socket (an upgrade's turret). */
  z.object({ kind: z.literal('structure'), structure: ContentId }).strict(),
]);
export type Effect = z.infer<typeof Effect>;

// ── The Wayfarer ────────────────────────────────────────────────────────────────────────────────

/** The player's character (docs/game/03-wayfarer.md). */
export const Wayfarer = z
  .object({
    $schema: z.string().optional(),
    ...named,
    health: z.number().int().min(1).max(500),
    /** Top speed in m per second. */
    speed: z.number().min(1).max(15),
    /** Steps from rest to top speed (and back to rest without input). */
    accel: z.number().int().min(1).max(60),
    /** Its speed on ash drift (`~` cells, docs/game/06-maps.md#the-legend), a share of its own. */
    drift: share,
    radius: z.number().min(0.2).max(1),
    /** Pickups within this distance drift to the Wayfarer. */
    pickupRadius: metres,
    /** Steps without further damage after a hit. */
    mercy: steps,
    weapon: ContentId,
    skills: z.object({ dash: ContentId, burst: ContentId, mark: ContentId }).strict(),
    asset: ContentId,
  })
  .strict();
export type Wayfarer = z.infer<typeof Wayfarer>;

/** How a weapon attacks by itself (docs/game/03-wayfarer.md#the-weapon). */
export const Weapon = z
  .object({
    $schema: z.string().optional(),
    ...named,
    attack: z.discriminatedUnion('kind', [
      /** A swing that hits everything in an arc in front, toward the target. */
      z
        .object({
          kind: z.literal('arc'),
          range: metres,
          arc: z.number().int().min(20).max(360),
          damage: bigDamage,
          every: steps,
          maxTargets: z.number().int().min(1).max(12),
        })
        .strict(),
      /** A projectile toward the target (the Storm Bow and the Resonance Staff, after the MVP). */
      z
        .object({
          kind: z.literal('shot'),
          range: metres,
          damage: bigDamage,
          every: steps,
          speed: z.number().min(1).max(60),
          pierce: z.number().int().min(0).max(8),
        })
        .strict(),
    ]),
    critChance: share,
    critMul: z.number().min(1).max(4),
    asset: ContentId,
  })
  .strict();
export type Weapon = z.infer<typeof Weapon>;

/** One of the three active skills (docs/game/03-wayfarer.md#skills). */
export const Skill = z
  .object({
    $schema: z.string().optional(),
    ...named,
    slot: SkillSlot,
    cooldown: steps,
    action: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('dash'), distance: metres, steps, invulnerable: z.boolean() }).strict(),
      z
        .object({
          kind: z.literal('burst'),
          radius: metres,
          damage: bigDamage,
          knockback: metres,
          windup: steps,
        })
        .strict(),
      /** Guardian's Mark: a place the colossus answers with its directed support. */
      z
        .object({
          kind: z.literal('mark'),
          /** How far from the Wayfarer a mark may be placed. */
          range: metres,
          /** Steps until the colossus answers, inside and outside the Wake. */
          response: z.object({ inWake: steps, outside: steps }).strict(),
          /** The colossus answers only within this distance of its body. */
          reach: metres,
          /** The cooldown's multiplier while inside the Wake. */
          nearCooldown: multiplier,
        })
        .strict(),
    ]),
  })
  .strict()
  .refine((s) => s.action.kind === s.slot, { message: 'a skill acts as its slot says', path: ['action'] });
export type Skill = z.infer<typeof Skill>;

// ── The colossus ────────────────────────────────────────────────────────────────────────────────

/** What a broken zone costs until it is mended (docs/game/04-colossus.md#zones). */
export const BrokenZone = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('slow'), mul: multiplier }).strict(),
  z.object({ kind: z.literal('no_support'), action: z.enum(['slam', 'pulse', 'sweep']) }).strict(),
  z.object({ kind: z.literal('no_structures') }).strict(),
  z.object({ kind: z.literal('none') }).strict(),
]);

/** The living colossus (docs/game/04-colossus.md). */
export const Colossus = z
  .object({
    $schema: z.string().optional(),
    ...named,
    vitality: z.number().int().min(100).max(50_000),
    /** The share of incoming damage the armour takes away. */
    armour: z.number().min(0).max(0.8),
    /** Big hits wear it down; at zero the colossus staggers. */
    stability: z.number().int().min(1).max(10_000),
    staggerSteps: steps,
    /** Vitality per second restored while nothing hurts it. */
    recovery: z.number().min(0).max(100),
    coreEnergy: z
      .object({
        max: z.number().int().min(1).max(1000),
        regen: z.number().min(0).max(50),
        /** What lifting a fallen Wayfarer costs (docs/game/03-wayfarer.md#falling). */
        lift: z.number().int().min(0).max(1000),
      })
      .strict(),
    /** Walking speed along the route in m per second, and its turning in degrees per second. */
    walkSpeed: z.number().min(0.2).max(6),
    turnRate: z.number().min(1).max(180),
    /** One step of a foot, in m; a stride is two. */
    stepLength: metres,
    /** The feet in the body's frame (x right, z front), in the order they step. */
    feet: z
      .array(
        z.object({ x: z.number().min(-20).max(20), z: z.number().min(-20).max(20), radius: metres }).strict(),
      )
      .min(2)
      .max(6),
    footfall: z.object({ radius: metres, damage: bigDamage, knockback: metres }).strict(),
    /** The Guardian's Wake round the colossus (docs/game/05-exploration.md#the-wake). */
    wake: z
      .object({
        radius: metres,
        damageTaken: multiplier,
        /** The pickup radius inside it is the Wayfarer's × this (docs/game/03-wayfarer.md#numbers). */
        pickup: multiplier,
        regen: z.number().min(0).max(20),
        /** Beyond `far` the colossus slows to `waitSpeed`; at a transition it waits. */
        far: metres,
        waitSpeed: multiplier,
        /** Beyond `lost` the Wayfarer is lost: the recall is offered at once (05-exploration.md#distance-bands). */
        lost: metres,
        /**
         * While the Wayfarer is far or lost the colossus holds: blows wear its vitality down to this share of the most
         * and no lower (a journey never ends because the Wayfarer was far away; docs/systems/exploration.md).
         */
        holds: share,
      })
      .strict()
      .refine((w) => w.radius < w.far && w.far < w.lost, {
        message: 'the bands grow outward: radius < far < lost',
      }),
    zones: z
      .array(
        z.object({ zone: Zone, integrity: z.number().int().min(1).max(20_000), broken: BrokenZone }).strict(),
      )
      .min(1),
    /** The supports it has from the start (more come by upgrades). */
    supports: z.array(ContentId).min(1),
    /** Places on the back where structures stand. */
    structureSockets: z.number().int().min(0).max(6),
    /** Height in m, for the camera and the reach of its arms. */
    height: metres,
    asset: ContentId,
  })
  .strict()
  .refine((c) => new Set(c.zones.map((z) => z.zone)).size === c.zones.length, {
    message: 'each zone once',
    path: ['zones'],
  });
export type Colossus = z.infer<typeof Colossus>;

/** What starts an automatic support (docs/game/04-colossus.md#supports). */
export const SupportTrigger = z.discriminatedUnion('kind', [
  /** Asked by Guardian's Mark. */
  z.object({ kind: z.literal('mark') }).strict(),
  /** This many Hollow within the radius of its body. */
  z.object({ kind: z.literal('crowd'), radius: metres, count: z.number().int().min(1).max(60) }).strict(),
  /** The Wayfarer inside the Wake below this share of health. */
  z.object({ kind: z.literal('wayfarer_low'), below: share }).strict(),
  /** This many attackers on one zone. */
  z.object({ kind: z.literal('zone_attacked'), zone: Zone, count: z.number().int().min(1).max(20) }).strict(),
]);

/** A colossus ability (docs/game/04-colossus.md#supports): Groundbreaker, Resonance Pulse, the sweep. */
export const Support = z
  .object({
    $schema: z.string().optional(),
    ...named,
    trigger: SupportTrigger,
    energy: z.number().int().min(0).max(1000),
    cooldown: steps,
    /** Steps of wind-up, shown on the ground: the colossus's blows are read before they land. */
    windup: z.number().int().min(MIN_WARNING_STEPS).max(600),
    action: z.discriminatedUnion('kind', [
      z
        .object({
          kind: z.literal('slam'),
          radius: metres,
          damage: bigDamage,
          knockback: metres,
          stun: steps,
          /** Interrupts a breaker's big attack. */
          interrupts: z.boolean(),
        })
        .strict(),
      z
        .object({
          kind: z.literal('pulse'),
          radius: metres,
          damage: bigDamage,
          /** How far the wave shoves the Hollow out from the colossus; the Wayfarer it heals is never shoved. */
          knockback: metres,
          heal: z.number().int().min(0).max(100),
        })
        .strict(),
      z
        .object({
          kind: z.literal('sweep'),
          length: metres,
          width: metres,
          damage: bigDamage,
          knockback: metres,
        })
        .strict(),
    ]),
  })
  .strict();
export type Support = z.infer<typeof Support>;

/** Something built on the colossus's back (docs/game/04-colossus.md#structures). */
export const Structure = z
  .object({
    $schema: z.string().optional(),
    ...named,
    action: z.discriminatedUnion('kind', [
      z
        .object({
          kind: z.literal('turret'),
          range: metres,
          damage: bigDamage,
          every: steps,
          speed: z.number().min(1).max(80),
        })
        .strict(),
    ]),
    asset: ContentId,
  })
  .strict();
export type Structure = z.infer<typeof Structure>;

/** A permanent improvement of a zone, bought at the sanctuary (docs/game/09-progression.md#colossus-development). */
export const Upgrade = z
  .object({
    $schema: z.string().optional(),
    ...named,
    zone: Zone,
    rank: z.number().int().min(1).max(5),
    /** The upgrade of the rank before, if any. */
    requires: ContentId.optional(),
    /** Resource id → count. */
    cost: z.record(ContentId, z.number().int().min(1).max(999)),
    effects: z.array(Effect).min(1),
    /** What shows on the body: an attachment on sockets of the colossus's model (`COLOSSUS_SOCKETS`). */
    shows: z
      .object({
        asset: ContentId,
        sockets: z
          .array(z.string().regex(/^[a-z][a-z0-9_]*$/))
          .min(1)
          .max(4),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((u) => (u.rank === 1) === (u.requires === undefined), {
    message: 'rank 1 requires nothing; a later rank requires the one before',
    path: ['requires'],
  });
export type Upgrade = z.infer<typeof Upgrade>;

/** A choice offered during a journey (docs/game/09-progression.md#boons), for the Wayfarer or the colossus. */
export const Boon = z
  .object({
    $schema: z.string().optional(),
    ...named,
    /** The one line on its card. */
    blurb: TextKey,
    target: z.enum(['wayfarer', 'colossus']),
    rarity: Rarity,
    /** The effects at each rank; a later rank replaces the earlier rank's list. */
    ranks: z.array(z.array(Effect).min(1)).min(1).max(3),
    tags: z.array(ContentId).min(1),
    /** Offered only when the colossus carries this structure. */
    needsStructure: ContentId.optional(),
    icon: z.string().regex(/^[a-z][a-z0-9_]*$/),
  })
  .strict();
export type Boon = z.infer<typeof Boon>;
