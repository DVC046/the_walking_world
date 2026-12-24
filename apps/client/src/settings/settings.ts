// The player's settings (docs/systems/client.md#settings): one versioned document per device, kept
// in the guarded settings storage (never with saves: those go through the host). A zustand store
// holds it; every consumer reads it from here. It grows with the game: quality, sound, motion,
// the controls, vibration (card M5.C2).
import { create } from 'zustand';
import { readSetting, writeSetting } from '../platform/storage';

export interface Settings {
  version: 1;
  /** A locale code; null follows the device. */
  language: string | null;
}

export const DEFAULT_SETTINGS: Settings = { version: 1, language: null };

const KEY = 'ww.settings';

/** A stored document made safe: unknown or malformed fields fall back to their defaults. */
export function sanitize(value: unknown): Settings {
  const doc = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const language = typeof doc.language === 'string' && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(doc.language);
  return { version: 1, language: language ? (doc.language as string) : null };
}

function load(): Settings {
  const stored = readSetting(KEY);
  if (!stored) return DEFAULT_SETTINGS;
  try {
    return sanitize(JSON.parse(stored));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export const useSettings = create<Settings>(() => load());

export function updateSettings(patch: Partial<Omit<Settings, 'version'>>): void {
  const next = sanitize({ ...useSettings.getState(), ...patch });
  useSettings.setState(next);
  writeSetting(KEY, JSON.stringify(next));
}
