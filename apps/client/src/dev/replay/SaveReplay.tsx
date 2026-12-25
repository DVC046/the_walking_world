// The pause menu's "Save a replay" (card M2.D1), development builds only: the session on screen as a replay file
// (replay.ts), downloaded as `replay-<map>-<seed>-<step>.json`. The pause holds the steps, so the log and the hash are
// read at one step.
import type { Sample } from '../../game/sample';
import type { Session } from '../../game/session';
import { useT } from '../../i18n/i18n';
import { Button } from '../../ui/kit/kit';
import { cheatsOf } from '../live';
import { encodeReplay, makeReplay, type Replay } from './replay';

/** The replay of `session` on `sample` now. */
export function replayOf(session: Session, sample: Sample): Replay {
  return makeReplay(sample, {
    log: session.logText(),
    cheats: cheatsOf(session)?.text() ?? 'c1',
    steps: session.world.step,
    hash: session.hash(),
  });
}

/** The file's name: the map, the seed (safe characters only) and the step. */
export function replayName(r: Replay): string {
  return `replay-${r.map}-${r.seed.replace(/[^\w-]+/g, '_')}-${r.steps}.json`;
}

function download(r: Replay): void {
  const url = URL.createObjectURL(new Blob([encodeReplay(r)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = replayName(r);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function SaveReplay({ session, sample }: { session: Session; sample: Sample }) {
  const t = useT();
  return (
    <Button
      variant="secondary"
      icon="archive"
      wide
      data-testid="save-replay"
      onClick={() => download(replayOf(session, sample))}
    >
      {t('ui.dev.save_replay')}
    </Button>
  );
}
