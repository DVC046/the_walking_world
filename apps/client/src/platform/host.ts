// The host of this visit (docs/systems/host.md) and what the interface shows of it: whether the profile
// is saved, what went wrong with it, and the journey to resume. Nothing else in the client touches storage.
import {
  type Bought,
  BrowserHost,
  type Changed,
  type ContentSource,
  type Host,
  type Imported,
  type JourneyOutcome,
  type Kept,
  MemoryHost,
  PROFILE_FILE,
  type SaveProblem,
} from '@ww/host';
import { newProfile, type Profile, type SavedJourney, type Settings } from '@ww/shared/schemas';
import { create } from 'zustand';
import { databaseStore, localStore } from './storage';

/**
 * What the host's rules read of the data, downloaded the first time a map ends or an upgrade is bought (the game's
 * chunk has the registry by then): the title's chunk stays light.
 */
const content: ContentSource = () =>
  import('@ww/game-data').then((data) => ({
    enemies: data.ENEMIES_BY_ID,
    resources: data.RESOURCES_BY_ID,
    upgrades: data.UPGRADES_BY_ID,
  }));

/** `/?fresh`: a new profile in memory; the one on the device is neither read nor written. */
export function createHost(search: string): Host {
  if (new URLSearchParams(search).has('fresh')) return new MemoryHost(newProfile(), content);
  return new BrowserHost([databaseStore, localStore], newSaveId, content);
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

/**
 * A map has ended, however: what it gave joins the profile (materials, the Archive, the map reached), and the journey
 * after it is saved between two maps, else the save cleared. The answer says what the Archive gained.
 */
export async function finishMap(journey: SavedJourney): Promise<Kept> {
  const answer = await host.finishMap(journey);
  apply(answer);
  return answer;
}

/** An upgrade bought with the profile's materials (the sanctuary, M4.C2), or why not. */
export async function buyUpgrade(upgrade: string): Promise<Bought> {
  const answer = await host.buyUpgrade(upgrade);
  if (answer.ok) apply(answer);
  return answer;
}

/** A journey has ended, or is set down for a new one: the save cleared. */
export async function finishJourney(outcome: JourneyOutcome): Promise<void> {
  apply(await host.finishJourney(outcome));
}

/** The awakening has played, to its end or skipped (card M4.C4): later journeys begin without it. */
export async function sawAwakening(): Promise<void> {
  apply(await host.sawAwakening());
}

/** Lessons over, or every one (Skip all; card M5.C5): never taught again. */
export async function sawLessons(ids: readonly string[]): Promise<void> {
  if (ids.length) apply(await host.sawLessons(ids));
}

/** The settings' Show the lessons again (card M5.C5): the next journey teaches them all. */
export async function forgetLessons(): Promise<void> {
  apply(await host.forgetLessons());
}

/** The name a downloaded profile is saved under. */
export const PROFILE_FILE_NAME = 'the-walking-world-profile.json';

/** The profile as a file, downloaded (the settings' data, card M5.C2). */
export async function downloadProfile(): Promise<void> {
  const { text } = await host.exportProfile();
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = PROFILE_FILE_NAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A profile file the player chose, in the place of this one (migrated); one that cannot be read changes nothing. */
export async function importProfile(file: Blob): Promise<Imported> {
  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  const answer = await host.importProfile(text);
  if (answer.ok) apply(answer);
  return answer;
}

/** A new profile in the place of this one: everything gained is gone; the settings stay. */
export async function resetProfile(): Promise<Imported> {
  const profile = { ...newProfile(), settings: current.settings };
  const answer = await host.importProfile(JSON.stringify({ game: PROFILE_FILE, profile }));
  if (answer.ok) apply(answer);
  return answer;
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
