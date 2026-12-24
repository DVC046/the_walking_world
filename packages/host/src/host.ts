// The Host interface (docs/systems/host.md): everything the client may ask of what lasts between
// journeys. Every answer is data; no op rejects. The ops of the journey, the upgrades and the files are
// typed now and answer `not_yet` until their cards (M2–M4).
import type { Profile, Settings } from '@ww/shared/schemas';

/**
 * What went wrong with the saved profile:
 * - `set_aside`: it could not be read; the text is kept beside the new profile, never thrown away
 * - `recovered`: one copy could not be read, the other could: nothing is lost
 * - `newer`: a newer version of the game wrote it; it is left untouched and this visit is not saved
 * - `full`: the storage has no room; the visit goes on unsaved
 * - `unavailable`: the storage cannot be used at all
 */
export type SaveProblem = 'set_aside' | 'recovered' | 'newer' | 'full' | 'unavailable';

export interface Loaded {
  profile: Profile;
  /** Whether the profile is on the device now. */
  saved: boolean;
  problems: SaveProblem[];
}

export type NotYet = { ok: false; reason: 'not_yet' };

export type Changed = { ok: true; profile: Profile; saved: boolean; problem: SaveProblem | null } | NotYet;

/** What a map leaves behind (docs/architecture/technical-design.md#the-host-seam). The simulation writes it from M1. */
export interface MapSummary {
  seed: string;
  rulesVersion: string;
  outcome: 'arrived' | 'lost';
  /** Materials carried to the map's end, by resource id. */
  materials: Record<string, number>;
  /** Content ids found on the map (sites, relics, memories). */
  finds: string[];
}

/** How a journey ended: the save is cleared either way. */
export interface JourneyOutcome {
  journey: string;
  outcome: 'completed' | 'lost' | 'abandoned';
}

export type Bought = Changed | { ok: false; reason: 'unknown' | 'owned' | 'too_costly' };

export type Imported = Changed | { ok: false; reason: 'unreadable' | 'newer' };

export interface Host {
  /** The profile, migrated; problems reported, never a silent reset. */
  load(): Promise<Loaded>;
  saveSettings(settings: Settings): Promise<Changed>;
  finishMap(summary: MapSummary): Promise<Changed>;
  finishJourney(outcome: JourneyOutcome): Promise<Changed>;
  buyUpgrade(upgrade: string): Promise<Bought>;
  exportProfile(): Promise<{ ok: true; text: string } | NotYet>;
  importProfile(text: string): Promise<Imported>;
}
