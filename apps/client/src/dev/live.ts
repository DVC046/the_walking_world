// The cheats of the session on screen, for the dev panel and the dev handle (card M1.D2). The play screen attaches
// them when it makes its session in a development build; a production build never imports this file.
import { currentSession } from '../game/live';
import type { Session } from '../game/session';
import type { Cheats } from './cheats';

const bySession = new WeakMap<Session, Cheats>();

export function attachCheats(session: Session, cheats: Cheats): void {
  bySession.set(session, cheats);
}

export function cheatsOf(session: Session | null): Cheats | null {
  return (session && bySession.get(session)) ?? null;
}

/** The dev handle's `dev` (main.tsx): the cheat script and the events seen, of the session on screen. */
export const devHandle = {
  /** The cheats used so far as text (`c1 …`): with the log they replay the run (e2e/fixtures/replay.ts). */
  cheats: (): string | null => cheatsOf(currentSession())?.text() ?? null,
  /** Events seen so far, by type (the GameDriver's `waitFor`). */
  seen: (): Record<string, number> | null => {
    const c = cheatsOf(currentSession());
    return c ? { ...c.seen } : null;
  },
  /** God mode and the shapes, as the panel holds them. */
  god: (): boolean => cheatsOf(currentSession())?.state.god ?? false,
  shapes: (): boolean => cheatsOf(currentSession())?.shapes ?? false,
};
