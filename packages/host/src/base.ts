// What every host shares: the ops as changes to the profile, one at a time, in the order asked, and what a map and a
// purchase give it by the shared rules (@ww/shared/rules/archive, upgrades). A host says only how a profile is opened
// and stored.
import { type ArchiveBook, archiveAll } from '@ww/shared/rules/archive';
import { buyUpgrade, canBuyUpgrade } from '@ww/shared/rules/upgrades';
import { type Archive, newProfile, Profile, SavedJourney, Settings } from '@ww/shared/schemas';
import type {
  Bought,
  Changed,
  ContentSource,
  Exported,
  Host,
  HostContent,
  Imported,
  JourneyOutcome,
  Kept,
  Loaded,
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

/** No content: what a host is given by default (tests that buy nothing). Nothing can be bought; every Hollow is a creature. */
export const NO_CONTENT: HostContent = { enemies: {}, resources: {}, upgrades: {} };

const toArchive = (book: ArchiveBook): Archive => ({
  colossus: [...book.colossus],
  creatures: [...book.creatures],
  bosses: [...book.bosses],
  sites: [...book.sites],
  resources: [...book.resources],
  memories: [...book.memories],
});

/** The maps of `journey` this profile has not yet been given: those played since the save it holds of that journey. */
function unkept(profile: Profile, journey: SavedJourney): SavedJourney['played'] {
  const saved = profile.journey;
  const same = saved !== null && saved.journey === journey.journey && saved.seed === journey.seed;
  return journey.played.slice(same ? saved.played.length : Math.max(0, journey.played.length - 1));
}

export abstract class BaseHost implements Host {
  protected profile: Profile = newProfile();
  private queue: Promise<unknown> = Promise.resolve();
  private readonly source: ContentSource;
  private loaded: HostContent | null = null;

  /** `content`: what the rules read of the data, asked for the first time a map ends or an upgrade is bought. */
  constructor(content: ContentSource = () => NO_CONTENT) {
    this.source = content;
  }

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
   * A map has ended. What the maps played since the profile's save of this journey gave (the last one alone when it
   * holds none) joins the profile, however the map ended: its materials, its Archive entries (memories among them) and
   * the map reached. A map is given once: the journey saved between two maps marks what was. The journey is then saved
   * when it stands between two maps, else the save cleared (ADR 0025): one in progress at most.
   */
  finishMap(journey: SavedJourney): Promise<Kept> {
    return this.inTurn(async () => {
      const content = await this.content();
      const read = SavedJourney.safeParse(journey);
      const played = read.success ? unkept(this.profile, read.data) : [];
      const materials = { ...this.profile.materials };
      const maps = [...this.profile.maps];
      for (const { map, summary } of played) {
        for (const [id, n] of Object.entries(summary.materials))
          if (n > 0) materials[id] = (Object.hasOwn(materials, id) ? (materials[id] ?? 0) : 0) + n;
        if (!maps.includes(map)) maps.push(map);
      }
      const gain = archiveAll(
        this.profile.archive,
        played.map((p) => p.summary),
        content,
      );
      const saved = Profile.shape.journey.safeParse(journey);
      this.profile = {
        ...this.profile,
        materials,
        maps,
        archive: toArchive(gain.book),
        journey: saved.success ? saved.data : null,
      };
      return {
        ok: true as const,
        profile: this.profile,
        ...(await this.store(this.profile)),
        added: gain.added,
        memories: gain.memories,
      };
    });
  }
  /** The save cleared, however the journey ended. */
  finishJourney(_outcome: JourneyOutcome): Promise<Changed> {
    return this.change((profile) => ({ ...profile, journey: null }));
  }
  sawAwakening(): Promise<Changed> {
    return this.change((profile) => ({ ...profile, awakening: true }));
  }
  sawLessons(ids: readonly string[]): Promise<Changed> {
    return this.change((profile) => {
      const seen = new Set(profile.lessons);
      const added = [...new Set(ids)].filter((id) => !seen.has(id));
      return added.length ? { ...profile, lessons: [...profile.lessons, ...added] } : profile;
    });
  }
  forgetLessons(): Promise<Changed> {
    return this.change((profile) => ({ ...profile, lessons: [] }));
  }
  /**
   * An upgrade bought by the shared rule (rank order, materials, a relic carried home): its cost spent, the upgrade held
   * and in the Archive's `colossus`, and the journey saved between two maps carries it to its next map.
   */
  buyUpgrade(id: string): Promise<Bought> {
    return this.inTurn(async () => {
      const content = await this.content();
      const upgrade = Object.hasOwn(content.upgrades, id) ? content.upgrades[id] : undefined;
      if (!upgrade) return { ok: false as const, reason: 'unknown' as const };
      const { profile } = this;
      const verdict = canBuyUpgrade(upgrade, profile.upgrades, profile.materials, content.resources);
      if (!verdict.ok) return verdict;
      const bought = buyUpgrade(upgrade, profile.upgrades, profile.materials, content.resources);
      const archive = archiveAll(profile.archive, [{ upgrades: [id] }], content).book;
      const journey = profile.journey && {
        ...profile.journey,
        carry: { ...profile.journey.carry, upgrades: [...profile.journey.carry.upgrades, id] },
      };
      this.profile = {
        ...profile,
        materials: bought.materials,
        upgrades: bought.owned,
        archive: toArchive(archive),
        journey,
      };
      return { ok: true as const, profile: this.profile, ...(await this.store(this.profile)) };
    });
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

  /**
   * The content, asked for once: one that cannot be had (its download failed) is asked for again next time, and this
   * time the rules read none (materials and maps still count; nothing can be bought).
   */
  private async content(): Promise<HostContent> {
    if (this.loaded) return this.loaded;
    try {
      this.loaded = await this.source();
      return this.loaded;
    } catch {
      return NO_CONTENT;
    }
  }

  /** The change holds for this visit even when it could not be stored; the answer says which. */
  private change(make: (profile: Profile) => Profile): Promise<Changed> {
    return this.inTurn(async () => {
      this.profile = make(this.profile);
      return { ok: true as const, profile: this.profile, ...(await this.store(this.profile)) };
    });
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
