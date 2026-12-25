// The listening page (card M5.B1, docs/systems/audio.md#listening): every sound recipe as a button in the gallery,
// cues by their group and the music by its moment. A piece plays its footfall layers on a steady stand-in beat. The ids
// are the labels: this is a page for the people making the game.
import { SOUNDS } from '@ww/game-data';
import { type Music, musicSeconds, SOUND_GROUPS, type Sound } from '@ww/shared/schemas';
import { useEffect, useRef, useState } from 'react';
import { type PlayingMusic, playCue, playMusic } from '../../audio/synth';
import { useT } from '../../i18n/i18n';
import { Button } from '../kit/kit';

/** The stand-in footfall's beat on the listening page (s): about the colossus's gait. */
const FOOTFALL_EVERY = 1.6;

export function GallerySounds() {
  const t = useT();
  const [playing, setPlaying] = useState<string | null>(null);
  const current = useRef<{ stop(): void } | null>(null);

  const stop = () => {
    current.current?.stop();
    current.current = null;
    setPlaying(null);
  };
  // Leaving the page silences it.
  useEffect(() => () => current.current?.stop(), []);

  const play = (s: Sound) => {
    current.current?.stop();
    if (s.kind === 'cue') {
      const p = playCue(s);
      current.current = p;
      // A loop plays until it is stopped; a cue is over on its own.
      setPlaying(s.loop ? s.id : null);
      return;
    }
    current.current = withFootfalls(playMusic(s), s, stop);
    setPlaying(s.id);
  };

  const groups = [
    ...SOUND_GROUPS.map((g) => SOUNDS.filter((s) => s.kind === 'cue' && s.group === g)),
    music(),
  ];
  return (
    <div className="ww-stack" data-piece="sounds" data-quiet>
      <p className="ww-label">{t('ui.gallery.sounds')}</p>
      {groups.map((list) => (
        <div key={list[0]?.id} className="ww-gallery-sounds">
          {list.map((s) => (
            <Button
              key={s.id}
              variant={playing === s.id ? 'primary' : 'quiet'}
              data-sound={s.id}
              aria-pressed={playing === s.id}
              onClick={() => (playing === s.id ? stop() : play(s))}
            >
              {s.id}
            </Button>
          ))}
        </div>
      ))}
      <Button icon="back" onClick={stop} disabled={playing === null} data-testid="sounds-stop">
        {t('ui.gallery.stop')}
      </Button>
    </div>
  );
}

function music(): Music[] {
  return SOUNDS.filter((s): s is Music => s.kind === 'music');
}

/** A piece with its footfall layers on a steady beat until it is stopped, or over (then `over`). */
function withFootfalls(p: PlayingMusic, m: Music, over: () => void): { stop(): void } {
  const steps = m.layers.some((l) => l.on === 'footfall')
    ? setInterval(() => p.footfall(), FOOTFALL_EVERY * 1000)
    : null;
  const end = m.loop ? null : setTimeout(over, musicSeconds(m) * 1000 + 500);
  return {
    stop: () => {
      if (steps) clearInterval(steps);
      if (end) clearTimeout(end);
      p.stop();
    },
  };
}
