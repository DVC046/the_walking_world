// What lasts between journeys (docs/systems/host.md, ADR 0023): one document with a version number, kept
// by the host. A change of shape raises PROFILE_VERSION and adds a migration in
// packages/host/src/migrate.ts, with its test. A published version is never edited.
import { z } from 'zod';
import { ContentId } from './common';
import { Journey } from './world';

export const PROFILE_VERSION = 4;

const volume = (fallback: number) => z.number().min(0).max(1).catch(fallback);

/**
 * The player's settings (docs/game/13-ui-ux.md#settings). A field that cannot be read falls back alone: it never
 * condemns the profile, so a new field needs no migration (a profile written before it reads its default).
 */
export const Settings = z.object({
  /** A locale code; null follows the device. */
  language: z
    .string()
    .regex(/^[a-z]{2,3}(-[A-Z]{2})?$/)
    .nullable()
    .catch(null),
  /** The three buses' volumes, 0 to 1 (docs/systems/audio.md#in-the-game). */
  volumes: z
    .object({ music: volume(0.7), effects: volume(1), colossus: volume(1) })
    .catch({ music: 0.7, effects: 1, colossus: 1 }),
  muted: z.boolean().catch(false),
  /** The side the floating stick lives on; the skill buttons take the other. */
  stick: z.enum(['left', 'right']).catch('left'),
  /** The Mark's button: `drag` a tap marks the best group and a drag aims; `tap` every press marks the best group. */
  mark: z.enum(['drag', 'tap']).catch('drag'),
  /** How hard an aimed mark is drawn to the Hollow near it: `normal` the rule's snap alone, `strong` wider. */
  aim: z.enum(['normal', 'strong']).catch('normal'),
  /** The camera's shake at blows and footfalls. */
  shake: z.boolean().catch(true),
  /** Less motion in the scenes and the interface; the device's own preference reduces it too. */
  reducedMotion: z.boolean().catch(false),
  /** Colour-blind safe warnings: harm and help told apart by their pattern as well as their colour. */
  patterns: z.boolean().catch(false),
  /** The interface's text size. */
  text: z.enum(['normal', 'large', 'larger']).catch('normal'),
  /** Opted in to the playtest numbers (card M5.D3, docs/systems/settings.md#playtest-numbers): off by default. */
  metrics: z.boolean().catch(false),
});
export type Settings = z.infer<typeof Settings>;

export const DEFAULT_SETTINGS: Settings = {
  language: null,
  volumes: { music: 0.7, effects: 1, colossus: 1 },
  muted: false,
  stick: 'left',
  mark: 'drag',
  aim: 'normal',
  shake: true,
  reducedMotion: false,
  patterns: false,
  text: 'normal',
  metrics: false,
};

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
   * The first journey's lessons seen (M5.C5, docs/systems/lessons.md), in the order they ended: never taught again.
   * Skip all records every lesson; the settings' Show the lessons again empties it. Version 3 had none.
   */
  lessons: ids,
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
    settings: { ...DEFAULT_SETTINGS, volumes: { ...DEFAULT_SETTINGS.volumes } },
    materials: {},
    upgrades: [],
    archive: emptyArchive(),
    maps: [],
    awakening: false,
    lessons: [],
    journey: null,
  };
}
