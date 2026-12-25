// The migration chain (ADR 0023): a saved document of any older version becomes today's profile, one
// version at a time. A migration is never edited once released; each has its test (host.test.ts).
import { newProfile, PROFILE_VERSION, Profile } from '@ww/shared/schemas';

type Doc = Record<string, unknown>;

/** `MIGRATIONS[n]` takes a document of version n to version n + 1. */
const MIGRATIONS: Record<number, (old: Doc) => Doc> = {
  // Version 0: before the host, only the settings were kept, on their own (`ww.settings`, M0.C1).
  0: (old) => ({ ...newProfile(), version: 1, settings: old.settings ?? {} }),
  // Version 1 kept no journey (always null); version 2 keeps the one to resume (M3.D1, ADR 0025).
  1: (old) => ({ ...old, version: 2, journey: null }),
};

/**
 * `journeyLost`: the saved journey could not be read; the profile comes without it, and the host sets the copy that
 * held it aside (a journey never condemns the profile, as a settings field never does).
 */
export type Migrated =
  | { ok: true; profile: Profile; from: number; journeyLost: boolean }
  | { ok: false; why: 'corrupt' | 'newer' };

export function migrate(value: unknown): Migrated {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    return { ok: false, why: 'corrupt' };
  let doc = value as Doc;
  const from = doc.version;
  if (typeof from !== 'number' || !Number.isInteger(from) || from < 0) return { ok: false, why: 'corrupt' };
  if (from > PROFILE_VERSION) return { ok: false, why: 'newer' };
  try {
    for (let version = from; version < PROFILE_VERSION; version++) {
      const next = MIGRATIONS[version];
      if (!next) return { ok: false, why: 'corrupt' };
      doc = next(doc);
    }
  } catch {
    return { ok: false, why: 'corrupt' };
  }
  const journey = Profile.shape.journey.safeParse(doc.journey);
  const journeyLost = doc.journey !== undefined && !journey.success;
  const parsed = Profile.safeParse(journeyLost ? { ...doc, journey: null } : doc);
  return parsed.success
    ? { ok: true, profile: parsed.data, from, journeyLost }
    : { ok: false, why: 'corrupt' };
}
