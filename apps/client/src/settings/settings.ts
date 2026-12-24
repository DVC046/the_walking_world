// The player's settings (docs/systems/client.md#settings): part of the profile, kept by the host
// (docs/systems/host.md). A zustand store holds them for the interface; every consumer reads them from
// here. They grow with the game: quality, sound, motion, the controls, vibration (card M5.C2), each a
// field of the profile's `Settings` schema.
import { DEFAULT_SETTINGS, Settings } from '@ww/shared/schemas';
import { create } from 'zustand';
import { saveSettings } from '../platform/host';

export const useSettings = create<Settings>(() => ({ ...DEFAULT_SETTINGS }));

/** Takes over the profile's settings, before the first render. */
export function adoptSettings(settings: Settings): void {
  useSettings.setState(settings, true);
}

export function updateSettings(patch: Partial<Settings>): void {
  useSettings.setState(Settings.parse({ ...useSettings.getState(), ...patch }), true);
  void saveSettings(useSettings.getState());
}
