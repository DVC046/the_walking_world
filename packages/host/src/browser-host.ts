// The profile on the device, kept in every store it is given (the browser's: IndexedDB, then
// localStorage), so that one of them failing loses nothing. The rules that keep a save safe:
// - a copy that cannot be read is set aside before anything is written over it
// - a store that could not be read, or whose copy could not be set aside, is not written this visit
// - a save by a newer version of the game is never touched
// - a journey to resume that cannot be read is dropped from the profile, its copy set aside first
import { newProfile, PROFILE_VERSION, type Profile } from '@ww/shared/schemas';
import { BaseHost, type Stored } from './base';
import type { ContentSource, Loaded, SaveProblem } from './host';
import { migrate } from './migrate';

/** Text by key, on the device. Any op may reject: storage can be missing, blocked or full. */
export interface KeyStore {
  read(key: string): Promise<string | null>;
  write(key: string, text: string): Promise<void>;
}

export const PROFILE_KEY = 'ww.profile';
/** Copies set aside: `ww.profile.aside.1`, `.2` … */
export const ASIDE_KEY = 'ww.profile.aside';
/** Where the settings lived before the host: a profile of version 0. */
export const OLD_SETTINGS_KEY = 'ww.settings';

/** A stored copy: which save it belongs to, how many times that was written, the profile, its text. */
interface Copy {
  save: string;
  rev: number;
  profile: Profile;
  from: number;
  /** Its saved journey could not be read: the profile comes without it. */
  journeyLost: boolean;
  text: string;
}

type Read =
  | { kind: 'copy'; copy: Copy }
  | { kind: 'corrupt'; text: string }
  | { kind: 'empty' | 'newer' | 'unreadable' };

export class BrowserHost extends BaseHost {
  private readonly stores: readonly KeyStore[];
  private readonly newSaveId: () => string;
  /** The stores this visit may write. */
  private writable: readonly KeyStore[] = [];
  /** Why nothing may be written, when nothing may. */
  private closed: SaveProblem = 'unavailable';
  private save = '';
  private rev = 0;

  /** `stores` in order of trust: of two different saves, the first store's is played. `content`: BaseHost's. */
  constructor(stores: readonly KeyStore[], newSaveId: () => string, content?: ContentSource) {
    super(content);
    this.stores = stores;
    this.newSaveId = newSaveId;
  }

  protected async open(): Promise<Loaded> {
    const reads = await Promise.all(this.stores.map(readCopy));
    const best = pickCopy(reads);
    this.save = best?.save ?? this.newSaveId();
    this.rev = best?.rev ?? 0;

    if (reads.some((r) => r.kind === 'newer')) {
      this.writable = [];
      this.closed = 'newer';
      return { profile: best?.profile ?? newProfile(), saved: false, problems: ['newer'] };
    }

    const problems: SaveProblem[] = [];
    const writable: KeyStore[] = [];
    let current = best !== null && best.from === PROFILE_VERSION;
    for (const [i, store] of this.stores.entries()) {
      const read = reads[i] as Read;
      if (read.kind === 'unreadable') continue;
      const other = read.kind === 'copy' && read.copy.save !== this.save;
      if (read.kind === 'corrupt' || other) {
        const problem = best && !other ? 'recovered' : 'set_aside';
        if (!problems.includes(problem)) problems.push(problem);
        const text = read.kind === 'copy' ? read.copy.text : read.text;
        if (!(await setAside(text, [store, ...this.stores.filter((s) => s !== store)]))) {
          this.closed = 'full';
          continue;
        }
      }
      writable.push(store);
      if (read.kind !== 'copy' || other || read.copy.rev !== this.rev) current = false;
    }
    this.writable = writable;
    if (best?.journeyLost) {
      problems.push('journey_set_aside');
      current = false;
      if (!(await setAside(best.text, writable))) {
        this.writable = [];
        this.closed = 'full';
      }
    }

    const profile = best?.profile ?? (await this.oldSettings()) ?? newProfile();
    if (current && writable.length > 0) return { profile, saved: true, problems };
    const { saved, problem } = await this.store(profile);
    if (problem) problems.push(problem);
    return { profile, saved, problems };
  }

  protected async store(profile: Profile): Promise<Stored> {
    if (this.writable.length === 0) return { saved: false, problem: this.closed };
    this.rev += 1;
    const text = JSON.stringify({ save: this.save, rev: this.rev, profile });
    // All at once: localStorage is written before the page can go away, IndexedDB a moment later.
    const writes = await Promise.allSettled(this.writable.map((s) => s.write(PROFILE_KEY, text)));
    if (writes.some((w) => w.status === 'fulfilled')) return { saved: true, problem: null };
    const full = writes.some((w) => w.status === 'rejected' && isFull(w.reason));
    return { saved: false, problem: full ? 'full' : 'unavailable' };
  }

  private async oldSettings(): Promise<Profile | null> {
    for (const store of this.stores) {
      try {
        const text = await store.read(OLD_SETTINGS_KEY);
        if (text === null) continue;
        const old = migrate({ version: 0, settings: JSON.parse(text) });
        if (old.ok) return old.profile;
      } catch {
        // no old settings here
      }
    }
    return null;
  }
}

async function readCopy(store: KeyStore): Promise<Read> {
  let text: string | null;
  try {
    text = await store.read(PROFILE_KEY);
  } catch {
    return { kind: 'unreadable' };
  }
  if (text === null) return { kind: 'empty' };
  let doc: { save?: unknown; rev?: unknown; profile?: unknown } | null;
  try {
    doc = JSON.parse(text);
  } catch {
    return { kind: 'corrupt', text };
  }
  const migrated = migrate(doc?.profile);
  if (!migrated.ok) return migrated.why === 'newer' ? { kind: 'newer' } : { kind: 'corrupt', text };
  const { save, rev } = doc as { save?: unknown; rev?: unknown };
  if (typeof save !== 'string' || !Number.isSafeInteger(rev)) return { kind: 'corrupt', text };
  const { profile, from, journeyLost } = migrated;
  return { kind: 'copy', copy: { save, rev: rev as number, profile, from, journeyLost, text } };
}

/** The first store's save, in its latest copy. */
function pickCopy(reads: readonly Read[]): Copy | null {
  let best: Copy | null = null;
  for (const read of reads) {
    if (read.kind !== 'copy') continue;
    if (!best || (read.copy.save === best.save && read.copy.rev > best.rev)) best = read.copy;
  }
  return best;
}

/** Keeps a text under the next free aside key of the first store that takes it. */
async function setAside(text: string, stores: readonly KeyStore[]): Promise<boolean> {
  for (const store of stores) {
    try {
      let n = 1;
      for (;;) {
        const kept = await store.read(`${ASIDE_KEY}.${n}`);
        if (kept === text) return true;
        if (kept === null) break;
        n += 1;
      }
      await store.write(`${ASIDE_KEY}.${n}`, text);
      return true;
    } catch {
      // the next store may have room
    }
  }
  return false;
}

function isFull(reason: unknown): boolean {
  return (reason as { name?: unknown } | null)?.name === 'QuotaExceededError';
}
