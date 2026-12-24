// The skills and the giant's answer on the game canvas (card M1.C2, docs/systems/effects.md#skills): the Mark's aim,
// sigil and failure (MarkEffects), the colossus's blows and the dash's streak (BlowEffects). Mounted after the
// session's clock and the camera, so each frame reads the steps just run and shakes the camera where it stands.
import type { InputFrame } from '@ww/game-core';
import type { Session } from '../session';
import { BlowEffects } from './BlowEffects';
import { MarkEffects } from './MarkEffects';

export function SkillEffects({ session, aim }: { session: Session; aim: () => InputFrame | null }) {
  return (
    <>
      <MarkEffects session={session} aim={aim} />
      <BlowEffects session={session} />
    </>
  );
}
