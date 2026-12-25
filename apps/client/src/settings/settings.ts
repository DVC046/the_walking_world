// The player's settings (docs/systems/client.md#settings): part of the profile, kept by the host
// (docs/systems/host.md). A zustand store holds them for the interface; every consumer reads them from
// here, and what they change outside React (the mix, the root's text size and motion) follows each change.
import { DEFAULT_SETTINGS, Settings } from '@ww/shared/schemas';
import { create } from 'zustand';
import { setVolumes } from '../audio/mixer';
import { saveSettings } from '../platform/host';

export const useSettings = create<Settings>(() => structuredClone(DEFAULT_SETTINGS));

/** The mix's volumes and mute; `data-text` (the text size) and `data-motion` on the root, for the kit's CSS. */
function applySettings(s: Settings): void {
  setVolumes({ ...s.volumes, muted: s.muted });
  const root = globalThis.document?.documentElement;
  if (!root) return;
  root.dataset.text = s.text;
  root.dataset.motion = s.reducedMotion ? 'reduce' : 'full';
}

/** Takes over the profile's settings: before the first render, and after a profile is imported or reset. */
export function adoptSettings(settings: Settings): void {
  useSettings.setState(Settings.parse(settings), true);
  applySettings(useSettings.getState());
}

export function updateSettings(patch: Partial<Settings>): void {
  useSettings.setState(Settings.parse({ ...useSettings.getState(), ...patch }), true);
  applySettings(useSettings.getState());
  void saveSettings(useSettings.getState());
}

/** Whether the scenes hold still: the setting, or the device's own preference. */
export function reducedMotion(): boolean {
  if (useSettings.getState().reducedMotion) return true;
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Whether the camera shakes at blows and footfalls: the setting, and never with reduced motion. */
export function shakes(): boolean {
  return useSettings.getState().shake && !reducedMotion();
}
