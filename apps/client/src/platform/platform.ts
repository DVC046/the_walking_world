// Which shell the client runs in (docs/architecture/technical-design.md#platforms). One web build
// serves all of them: the browser now, a Capacitor shell for Android and an Electron shell for the
// desktop after the MVP (ADR 0009). Each shell is detected by its global, so the web build carries no
// dependency on either.

export type Platform = 'web' | 'android' | 'ios' | 'desktop';

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

interface ShellScope {
  Capacitor?: CapacitorGlobal;
  /** Set by the Electron shell's preload script (card M7.D1). */
  walkingWorldDesktop?: unknown;
}

export function detectPlatform(scope: ShellScope = globalThis as ShellScope): Platform {
  if (scope.walkingWorldDesktop) return 'desktop';
  const capacitor = scope.Capacitor;
  if (capacitor?.isNativePlatform?.()) return capacitor.getPlatform?.() === 'ios' ? 'ios' : 'android';
  return 'web';
}

export const platform: Platform = detectPlatform();
export const isNative = platform !== 'web';
