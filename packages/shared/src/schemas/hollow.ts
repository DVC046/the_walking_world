// The Hollow and what the Wayfarer finds (docs/game/08-enemies.md, docs/game/05-exploration.md): enemies and
// their attacks under the fairness floors, resources, discovery sites and story memories.
import { z } from 'zod';
import { ContentId, TextKey } from './common';
import { Zone } from './content';
import {
  BIG_AREA,
  bigDamage,
  damage,
  MIN_BIG_WARNING_STEPS,
  MIN_WARNING_STEPS,
  metres,
  multiplier,
  named,
  share,
  steps,
} from './units';
import { Edge } from './world';

// ── The Hollow ──────────────────────────────────────────────────────────────────────────────────

/** What an enemy is for (docs/game/08-enemies.md#roles): rules read the role, never the id. */
export const EnemyRole = z.enum(['swarm', 'pursuer', 'ranged', 'defender', 'elite', 'breaker', 'burrower']);
export type EnemyRole = z.infer<typeof EnemyRole>;

/** One attack, always a phase machine: warn, act, rest (docs/game/07-fairness.md#how-danger-shows). */
export const Attack = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('bite'),
      damage,
      /** Damage when it bites the colossus instead. */
      colossusDamage: bigDamage,
      warn: steps,
      reach: metres,
      lunge: metres,
      /** How far a hit shoves the Wayfarer, in m. */
      knockback: metres,
      cooldown: steps,
    })
    .strict(),
  z
    .object({
      kind: z.literal('charge'),
      damage,
      colossusDamage: bigDamage,
      warn: steps,
      length: metres,
      width: metres,
      speed: z.number().min(1).max(40),
      /** How far a hit shoves the Wayfarer, in m. */
      knockback: metres,
      cooldown: steps,
    })
    .strict(),
  z
    .object({
      kind: z.literal('spit'),
      damage,
      colossusDamage: bigDamage,
      warn: steps,
      range: metres,
      speed: z.number().min(1).max(40),
      /** The landing circle warned where it comes down, in m. */
      radius: metres,
      /** The projectile's own radius, in m: a swing reaching this near it cuts it, a wall this near stops its sight. */
      projectile: z.number().min(0.05).max(2),
      /** How far a hit shoves the Wayfarer, in m. */
      knockback: metres,
      cooldown: steps,
    })
    .strict(),
  z
    .object({
      kind: z.literal('leap'),
      damage,
      warn: steps,
      range: metres,
      radius: metres,
      knockback: metres,
      cooldown: steps,
    })
    .strict(),
  /** A ring round the attacker. */
  z
    .object({
      kind: z.literal('ring'),
      damage,
      warn: steps,
      radius: metres,
      knockback: metres,
      cooldown: steps,
    })
    .strict(),
  /** Nearby Hollow grow faster for a while; it hurts nobody. */
  z
    .object({
      kind: z.literal('scream'),
      radius: metres,
      speed: multiplier,
      lasts: steps,
      warn: steps,
      cooldown: steps,
    })
    .strict(),
  /** A breaker's blow at a zone of the colossus; the Wayfarer may interrupt it. */
  z
    .object({
      kind: z.literal('maul'),
      zone: Zone,
      colossusDamage: bigDamage,
      stability: z.number().int().min(0).max(10_000),
      /** The circle it strikes on the colossus, in m. */
      radius: metres,
      warn: steps,
      cooldown: steps,
    })
    .strict(),
]);
export type Attack = z.infer<typeof Attack>;

/** How an enemy moves, highest priority first (ADR 0013; docs/game/08-enemies.md#behaviours). */
export const Behaviour = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('chase') }).strict(),
  z.object({ kind: z.literal('swarm'), spacing: metres }).strict(),
  z.object({ kind: z.literal('keep_distance'), min: metres, max: metres }).strict(),
  z.object({ kind: z.literal('guard'), radius: metres }).strict(),
  z.object({ kind: z.literal('flank'), angle: z.number().int().min(0).max(180) }).strict(),
  z.object({ kind: z.literal('burrow'), every: steps, under: steps }).strict(),
]);
export type Behaviour = z.infer<typeof Behaviour>;

const warnedEnough = (a: Attack): boolean => {
  if (a.kind === 'scream' || a.kind === 'maul') return a.warn >= MIN_WARNING_STEPS;
  if (a.damage === 0) return true;
  const area = a.kind === 'leap' || a.kind === 'ring' || a.kind === 'spit' ? a.radius : 0;
  return a.warn >= (area > BIG_AREA ? MIN_BIG_WARNING_STEPS : MIN_WARNING_STEPS);
};

/** A creature of the Hollow (docs/game/08-enemies.md). */
export const Enemy = z
  .object({
    $schema: z.string().optional(),
    ...named,
    role: EnemyRole,
    rank: z.enum(['common', 'elite', 'boss']),
    health: z.number().int().min(1).max(50_000),
    /** Top speed in m per second. */
    speed: z.number().min(0).max(15),
    /** Its speed on ash drift (`~` cells, docs/game/06-maps.md#the-legend), a share of its own. */
    drift: share,
    radius: z.number().min(0.2).max(8),
    /** 0 is pushed the whole knockback, 1 never moves. */
    mass: share,
    /** Whom it goes for: the Wayfarer within `aggro`, else what `prefer` says. */
    targets: z
      .object({
        prefer: z.enum(['wayfarer', 'colossus']),
        aggro: metres,
        /** The zone it attacks on the colossus. */
        zone: Zone.optional(),
        /** It hunts the Wayfarer only outside the Wake (the Hollow Stalker). */
        outsideWakeOnly: z.boolean().default(false),
      })
      .strict(),
    behaviours: z.array(Behaviour).min(1),
    attacks: z.array(Attack).min(1),
    /** A boss changes its attacks as its health falls (docs/game/08-enemies.md#the-ashen-maw). */
    phases: z
      .array(
        z
          .object({
            /** The phase starts when health falls below this share. */
            below: share,
            /** Steps it stands and roars as the phase begins, starting nothing (docs/systems/boss.md#phases). */
            roar: steps.min(1),
            /** Hollow it calls as it roars: each group round a spot on its edge of the colossus's way. */
            adds: z
              .array(
                z.object({ enemy: ContentId, count: z.number().int().min(1).max(20), edge: Edge }).strict(),
              )
              .default([]),
            attacks: z.array(Attack).min(1),
            /** Weak points that open while it rears; hitting them stuns it. */
            weakPoints: z
              .object({ count: z.number().int().min(1).max(6), health: bigDamage, open: steps })
              .strict()
              .optional(),
          })
          .strict(),
      )
      .optional(),
    drops: z
      .object({
        fragments: z.number().int().min(0).max(200),
        table: z
          .array(
            z.object({ resource: ContentId, chance: share, count: z.number().int().min(1).max(50) }).strict(),
          )
          .default([]),
      })
      .strict(),
    asset: ContentId,
  })
  .strict()
  .refine((e) => [...e.attacks, ...(e.phases ?? []).flatMap((p) => p.attacks)].every(warnedEnough), {
    message: `an attack that hurts warns ≥ ${MIN_WARNING_STEPS} steps, an area over ${BIG_AREA} m ≥ ${MIN_BIG_WARNING_STEPS}`,
    path: ['attacks'],
  })
  .refine(
    (e) => [...e.attacks, ...(e.phases ?? []).flatMap((p) => p.attacks)].every((a) => a.cooldown >= a.warn),
    {
      message: 'an attacker rests at least as long as it warns',
      path: ['attacks'],
    },
  )
  .refine((e) => (e.rank === 'boss') === (e.phases !== undefined), {
    message: 'a boss has phases, and only a boss',
    path: ['phases'],
  });
export type Enemy = z.infer<typeof Enemy>;

// ── Resources, discoveries, memories ────────────────────────────────────────────────────────────

/** What can be picked up (docs/game/09-progression.md#resources). */
export const Resource = z
  .object({
    $schema: z.string().optional(),
    ...named,
    /** `fragment`: fills the boon bar, gone at a journey's end; `material`: kept; `relic`: kept, carried home. */
    kind: z.enum(['fragment', 'material', 'relic']),
    radius: z.number().min(0.05).max(2),
    /** Drifts to the Wayfarer within the pickup radius. */
    magnet: z.boolean(),
    /** A relic counts only when carried into the Wake; dropped where the Wayfarer falls. */
    carried: z.boolean(),
    /** The share of its speed the Wayfarer runs at while carrying it (a carried relic only; none: full speed). */
    carrySpeed: share.optional(),
    asset: ContentId,
  })
  .strict()
  .refine((r) => r.carried === (r.kind === 'relic'), {
    message: 'relics, and only relics, are carried',
    path: ['carried'],
  })
  .refine((r) => r.carried || r.carrySpeed === undefined, {
    message: 'only a carried relic slows its carrier',
    path: ['carrySpeed'],
  });
export type Resource = z.infer<typeof Resource>;

/** A place worth leaving the colossus for (docs/game/05-exploration.md#sites). */
export const Discovery = z
  .object({
    $schema: z.string().optional(),
    ...named,
    kind: z.enum(['shrine', 'workshop', 'settlement', 'grove', 'sanctuary', 'nest', 'passage']),
    /** Steps the Wayfarer holds the interaction; a hit interrupts it when `interruptible`. */
    channel: steps,
    interruptible: z.boolean(),
    rewards: z
      .array(
        z.discriminatedUnion('kind', [
          z
            .object({
              kind: z.literal('resource'),
              resource: ContentId,
              min: z.number().int().min(1),
              max: z.number().int().min(1),
            })
            .strict(),
          z.object({ kind: z.literal('memory'), memory: ContentId }).strict(),
          z.object({ kind: z.literal('boon_offer') }).strict(),
          z.object({ kind: z.literal('heal'), share }).strict(),
        ]),
      )
      .min(1),
    /** `profile`: its rare rewards come once per profile, later visits give the rest. */
    once: z.enum(['journey', 'profile']),
    asset: ContentId,
  })
  .strict();
export type Discovery = z.infer<typeof Discovery>;

/** A story memory: a few short lines and a picture (docs/game/02-story.md#memories). */
export const Memory = z
  .object({
    $schema: z.string().optional(),
    ...named,
    chapter: z.number().int().min(1).max(5),
    lines: z.array(TextKey).min(1).max(6),
  })
  .strict();
export type Memory = z.infer<typeof Memory>;
