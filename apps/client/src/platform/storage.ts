// Per-device settings (language, later quality and bindings). Every access is guarded: storage can
// be missing or throw (private windows, blocked site data). Saves never live here: they go through
// the host seam (docs/adr/0006-local-first-no-server-before-the-mvp.md).

export function readSetting(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSetting(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // settings are a convenience; the game runs without them
  }
}
