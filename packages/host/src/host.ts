// The Host interface (docs/systems/host.md): everything the client may ask of what lasts between
// journeys. Every answer is data; no op rejects.
import type { ArchiveContent, ArchiveEntry } from '@ww/shared/rules/archive';
import type { UpgradeRefusal } from '@ww/shared/rules/upgrades';
import type { Profile, SavedJourney, Settings, Upgrade } from '@ww/shared/schemas';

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

export type Changed = { ok: true; profile: Profile; saved: boolean; problem: SaveProblem | null };

/** A map's end: the profile, what the map added to the Archive (in order) and the memories it triggers (M4.C5). */
export type Kept = Changed & { added: readonly ArchiveEntry[]; memories: readonly string[] };

/** How a journey ended (or was set down for a new one): the save is cleared either way. */
export interface JourneyOutcome {
  journey: string;
  outcome: 'completed' | 'lost' | 'abandoned';
}

/** An upgrade bought, or the shared rule's refusal (`owned`, `rank`, `relic`, `materials`); `unknown`: no such one. */
export type Bought = Changed | { ok: false; reason: 'unknown' } | ({ ok: false } & UpgradeRefusal);

/** The profile as a file's text (`PROFILE_FILE`). */
export type Exported = { ok: true; text: string };

/**
 * An imported file takes the profile's place, migrated; one that cannot be read (`unreadable`) or was written by a
 * newer game (`newer`) changes nothing. Its journey to resume, if it cannot be read, is left out
 * (`journey_set_aside`: the file still holds it).
 */
export type Imported = Changed | { ok: false; reason: 'unreadable' | 'newer' };

/** What the host's rules read of the content (the registry's `ENEMIES_BY_ID`, `RESOURCES_BY_ID`, `UPGRADES_BY_ID`). */
export interface HostContent extends ArchiveContent {
  readonly upgrades: Readonly<Record<string, Upgrade>>;
}

/** The content, or its promise: the client downloads the registry only when a map ends or an upgrade is bought. */
export type ContentSource = () => HostContent | Promise<HostContent>;

export interface Host {
  /** The profile, migrated; problems reported, never a silent reset. */
  load(): Promise<Loaded>;
  saveSettings(settings: Settings): Promise<Changed>;
  /**
   * A map has ended, however (completed, fallen, left): `journey` is the journey after it (game-core's `JourneyState`;
   * the map's summary is its last `played`). Its materials, Archive entries and the map reached join the profile, once;
   * standing between two maps, the journey is saved to resume (ADR 0025); ended, the save is cleared.
   */
  finishMap(journey: SavedJourney): Promise<Kept>;
  finishJourney(outcome: JourneyOutcome): Promise<Changed>;
  /** The awakening's scene has played (M4.C4), to its end or skipped: only the first journey begun shows it. */
  sawAwakening(): Promise<Changed>;
  /** Lessons over (M5.C5), or every one (Skip all): they join the lessons seen, each once, never taught again. */
  sawLessons(ids: readonly string[]): Promise<Changed>;
  /** The settings' Show the lessons again: none seen, so the next journey teaches them all. */
  forgetLessons(): Promise<Changed>;
  /** An upgrade bought with the profile's materials, by the shared rule (M4.A3). */
  buyUpgrade(upgrade: string): Promise<Bought>;
  exportProfile(): Promise<Exported>;
  importProfile(text: string): Promise<Imported>;
}
