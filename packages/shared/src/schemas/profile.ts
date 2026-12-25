// What lasts between journeys (docs/systems/host.md, ADR 0023): one document with a version number, kept
// by the host. A change of shape raises PROFILE_VERSION and adds a migration in
// packages/host/src/migrate.ts, with its test. A published version is never edited.
import { z } from 'zod';
import { ContentId } from './common';
import { Journey } from './world';

export const PROFILE_VERSION = 3;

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

const ids = z.array(ContentId);

/**
 * The Living Archive (docs/game/09-progression.md#the-living-archive): its entries by section, each in the order first
 * met, as the shared rule keeps them (`ArchiveBook`, packages/shared/src/rules/archive.ts): `colossus` the upgrades it
 * has taken, `creatures` and `bosses` the Hollow defeated, `sites` the discoveries found (a journey starts with them),
 * `resources` those kept, `memories` those seen. Version 2 had `discovered` alone (now `sites`).
 */
export const Archive = z.object({
  colossus: ids,
  creatures: ids,
  bosses: ids,
  sites: ids,
  resources: ids,
  memories: ids,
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
  /** The colossus's upgrades bought with materials (M4.D3), in the order bought. */
  upgrades: ids,
  archive: Archive,
  /** The maps a journey has reached, in the order first reached. */
  maps: ids,
  /** Whether the awakening's scene has played (M4.C4): only the first launch must show it. */
  awakening: z.boolean(),
  /**
   * The journey to resume (ADR 0025), saved at the rest between two maps; null: none. One that cannot be read is set
   * aside on load (packages/host/src/migrate.ts), never the profile with it.
   */
  journey: SavedJourney.refine(resumable, 'a saved journey stands between two maps').nullable(),
});
export type Profile = z.infer<typeof Profile>;

export function emptyArchive(): Archive {
  return { colossus: [], creatures: [], bosses: [], sites: [], resources: [], memories: [] };
}

export function newProfile(): Profile {
  return {
    version: PROFILE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    materials: {},
    upgrades: [],
    archive: emptyArchive(),
    maps: [],
    awakening: false,
    journey: null,
  };
}
