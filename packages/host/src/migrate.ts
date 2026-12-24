// The migration chain (ADR 0023): a saved document of any older version becomes today's profile, one
// version at a time. A migration is never edited once released; each has its test (host.test.ts).
import { newProfile, PROFILE_VERSION, Profile } from '@ww/shared/schemas';

type Doc = Record<string, unknown>;

/** `MIGRATIONS[n]` takes a document of version n to version n + 1. */
const MIGRATIONS: Record<number, (old: Doc) => Doc> = {
  // Version 0: before the host, only the settings were kept, on their own (`ww.settings`, M0.C1).
  0: (old) => ({ ...newProfile(), version: 1, settings: old.settings ?? {} }),
};

export type Migrated = { ok: true; profile: Profile; from: number } | { ok: false; why: 'corrupt' | 'newer' };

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
  const parsed = Profile.safeParse(doc);
  return parsed.success ? { ok: true, profile: parsed.data, from } : { ok: false, why: 'corrupt' };
}
