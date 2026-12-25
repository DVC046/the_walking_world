// `/?replay=<url>` (card M2.D1), development builds only: fetches a saved replay (replay.ts), checks it, and hands the
// play screen its map and a source that plays its log and cheats at `REPLAY_SPEED`, stopping at its last step. The
// URL is any the dev server answers (a file under `apps/client/public/`, or Vite's `/@fs/<absolute path>`).
import { type ReactNode, useEffect, useState } from 'react';
import type { Replayed } from '../../game/Play';
import { useT } from '../../i18n/i18n';
import { decodeReplay, REPLAY_SPEED, replaySample, replaySource } from './replay';

type Loaded = { replayed: Replayed } | { problem: string } | null;

export default function ReplayLoad({ url, render }: { url: string; render(r: Replayed): ReactNode }) {
  const t = useT();
  const [loaded, setLoaded] = useState<Loaded>(null);
  useEffect(() => {
    let live = true;
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        return res.text();
      })
      .then((text) => {
        const replay = decodeReplay(text);
        const replayed: Replayed = {
          sample: replaySample(replay),
          source: replaySource(replay),
          speed: REPLAY_SPEED,
          until: replay.steps,
        };
        if (live) setLoaded({ replayed });
      })
      .catch((e: unknown) => {
        if (live) setLoaded({ problem: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      live = false;
    };
  }, [url]);
  if (loaded && 'replayed' in loaded) return render(loaded.replayed);
  return (
    <section className="ww-play">
      <p className="ww-play-problem" data-testid={loaded ? 'play-problem' : 'replay-loading'}>
        {loaded ? t('ui.dev.replay_failed', { reason: loaded.problem }) : t('ui.dev.replay_loading')}
      </p>
    </section>
  );
}
