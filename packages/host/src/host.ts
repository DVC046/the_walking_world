// The Host interface (docs/systems/host.md): everything the client may ask of what lasts between
// journeys. Every answer is data; no op rejects. `buyUpgrade` is typed now and answers `not_yet` until its card
// (M4.D3).
import type { Profile, SavedJourney, Settings } from '@ww/shared/schemas';

/**
 * What went wrong with the saved profile:
 * - `set_aside`: it could not be read; the text is kept beside the new profile, never thrown away
 * - `journey_set_aside`: the journey to resume could not be read; the profile goes on without it, its copy kept aside
 * - `recovered`: one copy could not be read, the other could: nothing is lost
 * - `newer`: a newer version of the game wrote it; it is left untouched and this visit is not saved
 * - `full`: the storage has no room; the visit goes on unsaved
 * - `unavailable`: the storage cannot be used at all
 */
export type SaveProblem = 'set_aside' | 'journey_set_aside' | 'recovered' | 'newer' | 'full' | 'unavailable';

export interface Loaded {
  profile: Profile;
  /** Whether the profile is on the device now. */
  saved: boolean;
  problems: SaveProblem[];
}

export type NotYet = { ok: false; reason: 'not_yet' };

export type Changed = { ok: true; profile: Profile; saved: boolean; problem: SaveProblem | null } | NotYet;

/** How a journey ended (or was set down for a new one): the save is cleared either way. */
export interface JourneyOutcome {
  journey: string;
  outcome: 'completed' | 'lost' | 'abandoned';
}

export type Bought = Changed | { ok: false; reason: 'unknown' | 'owned' | 'too_costly' };

/** The profile as a file's text (`PROFILE_FILE`). */
export type Exported = { ok: true; text: string };

/**
 * An imported file takes the profile's place, migrated; one that cannot be read (`unreadable`) or was written by a
 * newer game (`newer`) changes nothing. Its journey to resume, if it cannot be read, is left out
 * (`journey_set_aside`: the file still holds it).
 */
export type Imported = Changed | { ok: false; reason: 'unreadable' | 'newer' };

export interface Host {
  /** The profile, migrated; problems reported, never a silent reset. */
  load(): Promise<Loaded>;
  saveSettings(settings: Settings): Promise<Changed>;
  /**
   * A map has ended: `journey` is the journey after it (game-core's `JourneyState`; the map's summary is its last
   * `played`). Standing between two maps, it is saved to resume (ADR 0025); ended, the save is cleared.
   */
  finishMap(journey: SavedJourney): Promise<Changed>;
  finishJourney(outcome: JourneyOutcome): Promise<Changed>;
  buyUpgrade(upgrade: string): Promise<Bought>;
  exportProfile(): Promise<Exported>;
  importProfile(text: string): Promise<Imported>;
}
