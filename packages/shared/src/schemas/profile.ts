// What lasts between journeys (docs/systems/host.md, ADR 0023): one document with a version number, kept
// by the host. A change of shape raises PROFILE_VERSION and adds a migration in
// packages/host/src/migrate.ts, with its test. A published version is never edited.
import { z } from 'zod';
import { ContentId } from './common';

export const PROFILE_VERSION = 1;

/** The player's settings. A field that cannot be read falls back alone: it never condemns the profile. */
export const Settings = z.object({
  /** A locale code; null follows the device. */
  language: z
    .string()
    .regex(/^[a-z]{2,3}(-[A-Z]{2})?$/)
    .nullable()
    .catch(null),
});
export type Settings = z.infer<typeof Settings>;

export const DEFAULT_SETTINGS: Settings = { language: null };

/** The Living Archive: what the Wayfarer has met and found. Empty until card M4 fills it. */
export const Archive = z.object({
  /** The content ids discovered so far, in the order they were found. */
  discovered: z.array(ContentId),
});
export type Archive = z.infer<typeof Archive>;

export const Profile = z.object({
  version: z.literal(PROFILE_VERSION),
  settings: Settings,
  /** Materials carried home, by resource id (M2 on); a lost journey keeps them too. */
  materials: z.record(ContentId, z.int().nonnegative()),
  archive: Archive,
  /** A journey to resume (ADR 0025): none in version 1; its shape arrives with the saves (M3) and a migration. */
  journey: z.null(),
});
export type Profile = z.infer<typeof Profile>;

export function newProfile(): Profile {
  return {
    version: PROFILE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    materials: {},
    archive: { discovered: [] },
    journey: null,
  };
}
