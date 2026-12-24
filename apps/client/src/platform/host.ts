// The host of this visit (docs/systems/host.md) and what the interface shows of it: whether the profile
// is saved, and what went wrong with it. Nothing else in the client touches storage.
import { BrowserHost, type Host, MemoryHost, type SaveProblem } from '@ww/host';
import { newProfile, type Profile, type Settings } from '@ww/shared/schemas';
import { create } from 'zustand';
import { databaseStore, localStore } from './storage';

/** `/?fresh`: a new profile in memory; the one on the device is neither read nor written. */
export function createHost(search: string): Host {
  if (new URLSearchParams(search).has('fresh')) return new MemoryHost();
  return new BrowserHost([databaseStore, localStore], newSaveId);
}

/** Not `randomUUID`: a phone on the desk opens the game over plain http, where it does not exist. */
function newSaveId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const host = createHost(globalThis.location?.search ?? '');

export interface Saves {
  saved: boolean;
  /** What the player should know; `recovered` lost nothing and stays in the console. */
  problem: Exclude<SaveProblem, 'recovered'> | null;
}

export const useSaves = create<Saves>(() => ({ saved: false, problem: null }));

/** The profile as it stands this visit. */
let current: Profile = newProfile();

export function currentProfile(): Profile {
  return current;
}

/** The profile, before the first render. */
export async function openProfile(): Promise<Profile> {
  const { profile, saved, problems } = await host.load();
  current = profile;
  if (problems.length > 0) console.warn(`[host] the saved profile: ${problems.join(', ')}`);
  useSaves.setState({ saved, problem: problems.find((p) => p !== 'recovered') ?? null });
  return profile;
}

export async function saveSettings(settings: Settings): Promise<void> {
  const answer = await host.saveSettings(settings);
  if (!answer.ok) return;
  current = answer.profile;
  const { saved, problem } = answer;
  // A profile set aside stays on show for the visit; a failure to save shows while it lasts.
  useSaves.setState((s) => ({
    saved,
    problem: problem && problem !== 'recovered' ? problem : s.problem === 'set_aside' ? s.problem : null,
  }));
}
