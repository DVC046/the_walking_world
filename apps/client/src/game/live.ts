// The session on screen, held outside the lazy game chunk so the dev handle (main.tsx) can read it without
// loading three. The play screen sets it on entering and clears it on leaving.
import type { Session } from './session';

let live: Session | null = null;
let opened = 0;

export function enterSession(session: Session): void {
  live = session;
  opened++;
}

export function leaveSession(session: Session): void {
  if (live === session) live = null;
}

/** The session on screen, or null off the play screen. */
export function currentSession(): Session | null {
  return live;
}

/** Sessions on screen now (0 or 1) and entered since the page loaded: leaving and coming back leaves one. */
export function sessionCount(): { live: number; opened: number } {
  return { live: live ? 1 : 0, opened };
}
