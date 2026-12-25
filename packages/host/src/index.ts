// The host seam (docs/systems/host.md): where the game keeps what lasts between journeys, the profile
// (materials, the colossus's upgrades, the Archive, memories, a journey to resume) and the settings. The
// browser keeps it on the device (ADR 0006); Capacitor and Electron hosts follow the MVP.
export { NO_CONTENT, PROFILE_FILE, readProfileFile } from './base';
export { ASIDE_KEY, BrowserHost, type KeyStore, OLD_SETTINGS_KEY, PROFILE_KEY } from './browser-host';
export type {
  Bought,
  Changed,
  ContentSource,
  Exported,
  Host,
  HostContent,
  Imported,
  JourneyOutcome,
  Kept,
  Loaded,
  SaveProblem,
} from './host';
export { MemoryHost } from './memory-host';
export { type Migrated, migrate } from './migrate';
