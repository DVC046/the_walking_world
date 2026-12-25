// What lasts between journeys (docs/systems/host.md, ADR 0023): one document with a version number, kept
// by the host. A change of shape raises PROFILE_VERSION and adds a migration in
// packages/host/src/migrate.ts, with its test. A published version is never edited.
import { z } from 'zod';
import { ContentId } from './common';
import { Journey } from './world';

export const PROFILE_VERSION = 2;

/** The player's settings. A field that cannot be read falls back alone: it never condemns the profile. */
export const Settings = z.object({
  /** A locale code; null follows the device. */
  language: z
    .string()
    .regex(/^[a-z]{2,3}(-[A-Z]{2})?$/)
    .nullable()
    .catch(null),
});
export type Settings = z.infer<typeof Settings>;

export const DEFAULT_SETTINGS: Settings = { language: null };

/** The Living Archive: what the Wayfarer has met and found. Empty until card M4 fills it. */
export const Archive = z.object({
  /** The content ids discovered so far, in the order they were found. */
  discovered: z.array(ContentId),
});
export type Archive = z.infer<typeof Archive>;

const count = z.int().nonnegative();
const counts = z.record(ContentId, count);
const End = z.enum(['completed', 'fallen', 'left']);
const Fall = z.enum(['colossus', 'wayfarer']);

/** A map played, as the journey keeps it (game-core's `MapPlayed`): a map left from the pause has `left`. */
const MapPlayed = z.object({
  map: ContentId,
  seed: z.string(),
  summary: z.object({
    outcome: End,
    fell: Fall.optional(),
    steps: count,
    defeated: count,
    lifted: count,
    zonesBroken: count,
    vitality: z.number().nonnegative(),
    fragments: count,
    materials: counts,
    // What the Living Archive reads (M4.A5): absent from saves made before it, read as none.
    defeatedKinds: counts.default({}),
    found: z.array(ContentId).default([]),
    memories: z.array(ContentId).default([]),
  }),
});

/**
 * A journey as game-core keeps it between maps (`JourneyState`, docs/systems/expedition.md): plain data, so the save
 * of ADR 0025 is this state as it is (app/resume.ts in the client checks that the two shapes agree).
 */
export const SavedJourney = z.object({
  journey: ContentId,
  kind: Journey.shape.kind,
  maps: z.array(ContentId).min(1),
  seed: z.string(),
  wayfarer: ContentId,
  colossus: ContentId,
  /** The next map's index. */
  next: count,
  carry: z.object({
    /** The colossus's vitality at the next map's start; null: full. */
    vitality: z.number().nonnegative().nullable(),
    boons: z.array(ContentId),
    upgrades: z.array(ContentId),
    discovered: z.array(ContentId),
  }),
  played: z.array(MapPlayed),
  materials: counts,
  memories: z.array(ContentId),
  end: End.nullable(),
  fell: Fall.optional(),
});
export type SavedJourney = z.infer<typeof SavedJourney>;

/** Whether a journey stands between two maps, a map played and one still to play: only such a one is kept to resume. */
export function resumable(journey: SavedJourney): boolean {
  return journey.end === null && journey.next > 0 && journey.next < journey.maps.length;
}

export const Profile = z.object({
  version: z.literal(PROFILE_VERSION),
  settings: Settings,
  /** Materials carried home, by resource id (M2 on); a lost journey keeps them too. */
  materials: z.record(ContentId, z.int().nonnegative()),
  archive: Archive,
  /**
   * The journey to resume (ADR 0025), saved at the rest between two maps; null: none. One that cannot be read is set
   * aside on load (packages/host/src/migrate.ts), never the profile with it.
   */
  journey: SavedJourney.refine(resumable, 'a saved journey stands between two maps').nullable(),
});
export type Profile = z.infer<typeof Profile>;

export function newProfile(): Profile {
  return {
    version: PROFILE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    materials: {},
    archive: { discovered: [] },
    journey: null,
  };
}
