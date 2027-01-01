// The title: the name and the way into a journey over the game's key art, laid out by the screen class
// (docs/game/13-ui-ux.md#screens). The picture is up with the words; the 3D chunk loads behind them and wakes it
// (rendering/title/TitleCanvas.tsx).
import { lazy, Suspense, useEffect, useState } from 'react';
import { useFlow } from '../../app/flow';
import { useMusic } from '../../audio/music';
import { useT } from '../../i18n/i18n';
import { useSaves } from '../../platform/host';
import { useProbe } from '../../rendering/probe/probe-store';
import { type KeyArt, keyArtFor } from '../../rendering/title/layout';
import { Button } from '../kit/kit';

const TitleCanvas = lazy(() => import('../../rendering/title/TitleCanvas'));

const WIDE = keyArtFor(false);
const UPRIGHT = keyArtFor(true);
const focusOf = (a: KeyArt) => `${a.focus.x * 100}% ${a.focus.y * 100}%`;

/**
 * The moving picture starts once the words are up and the page is idle (card M5.D2): three and its shaders take the main
 * thread for a while on a mid phone, and Begin answers first (e2e `load`, docs/systems/performance.md#the-first-load).
 */
function useIdle(): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (typeof requestIdleCallback !== 'function') {
      const id = setTimeout(() => setIdle(true), 200);
      return () => clearTimeout(id);
    }
    const id = requestIdleCallback(() => setIdle(true), { timeout: 1000 });
    return () => cancelIdleCallback(id);
  }, []);
  return idle;
}

export function Title() {
  const t = useT();
  useMusic('title');
  const go = useFlow((s) => s.go);
  const begin = useFlow((s) => s.begin);
  const backend = useProbe((s) => s.backend);
  const awakened = useFlow((s) => s.awakened);
  const saved = useSaves((s) => s.journey) !== null;
  // A quiet word when the profile is not saved or something was set aside (the settings say what).
  const saves = useSaves((s) => s.problem ?? (s.saved ? 'device' : 'unsaved'));
  // The first journey ever: straight to the expedition and its awakening; after it, the journey hub.
  const first = !awakened && !saved;
  const idle = useIdle();

  return (
    <section className="ww-title">
      <div className="ww-title-stage">
        <picture>
          <source media="(orientation: portrait)" srcSet={UPRIGHT.src} />
          <img
            className="ww-title-art"
            src={WIDE.src}
            alt=""
            fetchPriority="high"
            style={
              {
                '--ww-art-wide': focusOf(WIDE),
                '--ww-art-upright': focusOf(UPRIGHT),
              } as React.CSSProperties
            }
          />
        </picture>
        <Suspense fallback={null}>{idle ? <TitleCanvas /> : null}</Suspense>
      </div>

      <header className="ww-title-brand">
        <p className="ww-label">{t('ui.title.eyebrow')}</p>
        <h1>{t('ui.title.name')}</h1>
        <p className="ww-note">{t('ui.title.tagline')}</p>
      </header>

      <footer className="ww-title-actions">
        {/*
          Begin the journey: the first time, the expedition and its awakening (app/flow.ts); after it the journey hub
          (Journeys.tsx), Continue when a journey waits between maps (app/resume.ts). The sanctuary and the Living
          Archive open from here.
        */}
        <div className="ww-doors">
          <Button
            variant="primary"
            icon={saved ? 'play' : 'expedition'}
            data-testid="begin"
            data-saved={saved}
            onClick={first ? () => begin() : () => go('journeys')}
          >
            {t(first ? 'ui.title.play' : saved ? 'ui.title.continue' : 'ui.title.journeys')}
          </Button>
          <Button icon="colossus" data-testid="open-sanctuary" onClick={() => go('sanctuary')}>
            {t('ui.title.sanctuary')}
          </Button>
          <Button icon="archive" data-testid="open-archive" onClick={() => go('archive')}>
            {t('ui.title.archive')}
          </Button>
        </div>
        <div className="ww-row">
          <Button variant="quiet" icon="settings" data-testid="open-settings" onClick={() => go('settings')}>
            {t('ui.title.settings')}
          </Button>
          {import.meta.env.DEV ? (
            <Button variant="quiet" data-testid="open-gallery" onClick={() => go('gallery')}>
              {t('ui.title.gallery')}
            </Button>
          ) : null}
        </div>
        <p className="ww-status">
          <span>{t('ui.status.version', { version: __APP_VERSION__ })}</span>
          <span data-renderer={backend}>{t(`ui.status.renderer.${backend}`)}</span>
          <span data-saves={saves}>{t(saves === 'device' ? 'ui.status.saves' : 'ui.status.unsaved')}</span>
        </p>
      </footer>
    </section>
  );
}
