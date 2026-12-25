// The host of this visit (docs/systems/host.md) and what the interface shows of it: whether the profile
// is saved, what went wrong with it, and the journey to resume. Nothing else in the client touches storage.
import {
  BrowserHost,
  type Changed,
  type Host,
  type JourneyOutcome,
  MemoryHost,
  type SaveProblem,
} from '@ww/host';
import { newProfile, type Profile, type SavedJourney, type Settings } from '@ww/shared/schemas';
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
  /** The journey saved between two maps, to resume (ADR 0025, app/resume.ts); null: none. */
  journey: SavedJourney | null;
}

export const useSaves = create<Saves>(() => ({ saved: false, problem: null, journey: null }));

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
  useSaves.setState({
    saved,
    problem: problems.find((p) => p !== 'recovered') ?? null,
    journey: profile.journey,
  });
  return profile;
}

export async function saveSettings(settings: Settings): Promise<void> {
  apply(await host.saveSettings(settings));
}

/** A map has ended: the journey after it, saved between two maps, else the save cleared. */
export async function finishMap(journey: SavedJourney): Promise<void> {
  apply(await host.finishMap(journey));
}

/** A journey has ended, or is set down for a new one: the save cleared. */
export async function finishJourney(outcome: JourneyOutcome): Promise<void> {
  apply(await host.finishJourney(outcome));
}

/** What an op changed. A profile or journey set aside stays on show for the visit; a failure to save while it lasts. */
function apply(answer: Changed): void {
  if (!answer.ok) return;
  current = answer.profile;
  const { saved, problem } = answer;
  const kept = (p: Saves['problem']) => p === 'set_aside' || p === 'journey_set_aside';
  useSaves.setState((s) => ({
    saved,
    problem: problem && problem !== 'recovered' ? problem : kept(s.problem) ? s.problem : null,
    journey: answer.profile.journey,
  }));
}
