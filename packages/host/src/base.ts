// What every host shares: the ops as changes to the profile, one at a time, in the order asked. A host
// says only how a profile is opened and stored.
import { newProfile, Profile, type SavedJourney, Settings } from '@ww/shared/schemas';
import type {
  Bought,
  Changed,
  Exported,
  Host,
  Imported,
  JourneyOutcome,
  Loaded,
  NotYet,
  SaveProblem,
} from './host';
import { type Migrated, migrate } from './migrate';

export interface Stored {
  saved: boolean;
  problem: SaveProblem | null;
}

/** What marks a profile file as this game's (`exportProfile`). */
export const PROFILE_FILE = 'the_walking_world.profile';

/** A profile file's profile, migrated; `corrupt` when the text is not such a file. */
export function readProfileFile(text: string): Migrated {
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return { ok: false, why: 'corrupt' };
  }
  const file = doc as { game?: unknown; profile?: unknown } | null;
  if (file === null || typeof file !== 'object' || file.game !== PROFILE_FILE)
    return { ok: false, why: 'corrupt' };
  return migrate(file.profile);
}

const NOT_YET: NotYet = { ok: false, reason: 'not_yet' };

export abstract class BaseHost implements Host {
  protected profile: Profile = newProfile();
  private queue: Promise<unknown> = Promise.resolve();

  protected abstract open(): Promise<Loaded>;
  protected abstract store(profile: Profile): Promise<Stored>;

  load(): Promise<Loaded> {
    return this.inTurn(async () => {
      const loaded = await this.open();
      this.profile = loaded.profile;
      return loaded;
    });
  }

  saveSettings(settings: Settings): Promise<Changed> {
    return this.change((profile) => ({ ...profile, settings: Settings.parse(settings) }));
  }

  /**
   * The journey saved when it stands between two maps, else the save cleared (ADR 0025): one in progress at most. The
   * materials and finds a map gives the profile: card M4.D3, by the shared rules, from `journey.played`.
   */
  finishMap(journey: SavedJourney): Promise<Changed> {
    const saved = Profile.shape.journey.safeParse(journey);
    return this.change((profile) => ({ ...profile, journey: saved.success ? saved.data : null }));
  }
  /** The save cleared, however the journey ended. */
  finishJourney(_outcome: JourneyOutcome): Promise<Changed> {
    return this.change((profile) => ({ ...profile, journey: null }));
  }
  /** M4: an upgrade bought with materials. */
  async buyUpgrade(_upgrade: string): Promise<Bought> {
    return NOT_YET;
  }
  /** The profile as a file: `{ game: PROFILE_FILE, profile }`, the JSON a later `importProfile` reads. */
  exportProfile(): Promise<Exported> {
    return this.inTurn(async () => ({
      ok: true as const,
      text: `${JSON.stringify({ game: PROFILE_FILE, profile: this.profile }, null, 2)}\n`,
    }));
  }
  /** A file's profile, of any version, in the place of this one; a file that cannot be read changes nothing. */
  importProfile(text: string): Promise<Imported> {
    return this.inTurn(async () => {
      const read = readProfileFile(text);
      if (!read.ok) return { ok: false as const, reason: read.why === 'newer' ? 'newer' : 'unreadable' };
      this.profile = read.profile;
      const stored = await this.store(this.profile);
      const problem = stored.problem ?? (read.journeyLost ? 'journey_set_aside' : null);
      return { ok: true as const, profile: this.profile, saved: stored.saved, problem };
    });
  }

  /** The change holds for this visit even when it could not be stored; the answer says which. */
  private change(make: (profile: Profile) => Profile): Promise<Changed> {
    return this.inTurn(async () => {
      this.profile = make(this.profile);
      return { ok: true, profile: this.profile, ...(await this.store(this.profile)) };
    });
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
