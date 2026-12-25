// The play screen's sound (docs/systems/audio.md#in-the-game): mounted on the game canvas after the session's clock, it
// hands each frame's events to the game's audio (game.ts) and lets it go when the screen is left. Draws nothing.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type { Session } from '../game/session';
import { GameAudio } from './game';

export function GameSound({ session }: { session: Session }) {
  const sound = useMemo(() => new GameAudio(), []);
  useEffect(() => () => sound.dispose(), [sound]);
  useFrame((_, dt) => sound.frame(session.world, session.events, dt));
  return null;
}
