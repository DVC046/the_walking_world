// What every host shares: the ops as changes to the profile, one at a time, in the order asked. A host
// says only how a profile is opened and stored.
import { newProfile, type Profile, Settings } from '@ww/shared/schemas';
import type {
  Bought,
  Changed,
  Host,
  Imported,
  JourneyOutcome,
  Loaded,
  MapSummary,
  NotYet,
  SaveProblem,
} from './host';

export interface Stored {
  saved: boolean;
  problem: SaveProblem | null;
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

  /** M2: the materials a map gives, by a shared rule from the summary; M3: the journey saved. */
  async finishMap(_summary: MapSummary): Promise<Changed> {
    return NOT_YET;
  }
  /** M3: the save cleared. */
  async finishJourney(_outcome: JourneyOutcome): Promise<Changed> {
    return NOT_YET;
  }
  /** M4: an upgrade bought with materials. */
  async buyUpgrade(_upgrade: string): Promise<Bought> {
    return NOT_YET;
  }
  /** M4.D1: the profile as a file, and back. */
  async exportProfile(): Promise<NotYet> {
    return NOT_YET;
  }
  async importProfile(_text: string): Promise<Imported> {
    return NOT_YET;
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
