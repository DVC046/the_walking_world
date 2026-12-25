// What every host shares: the ops as changes to the profile, one at a time, in the order asked. A host
// says only how a profile is opened and stored.
import { newProfile, Profile, type SavedJourney, Settings } from '@ww/shared/schemas';
import type { Bought, Changed, Host, Imported, JourneyOutcome, Loaded, NotYet, SaveProblem } from './host';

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

  /**
   * The journey saved when it stands between two maps, else the save cleared (ADR 0025): one in progress at most. The
   * materials and finds a map gives the profile: card M4.D1, by the shared rules, from `journey.played`.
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
