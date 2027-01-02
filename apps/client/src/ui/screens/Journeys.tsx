// The journey hub (card M4.D2; docs/game/10-journey.md#sessions, 13-ui-ux.md#screens): what to play. A journey saved
// between two maps first, to Continue at its next map (app/resume.ts); then the expedition, and a quick journey for
// each map reached (journeys-view.ts: the data's, open from the start or once their map has been reached), a locked
// one with the map that opens it. Beginning a new journey sets a saved one down. The title's Begin leads here once
// the awakening has played; Back or Escape returns to the title. A chunk of its own: it reads the data.
import { JOURNEYS, JOURNEYS_BY_ID, MAPS_BY_ID } from '@ww/game-data';
import { useEffect, useMemo } from 'react';
import { stonesOf, useFlow } from '../../app/flow';
import { resume, resumeAt } from '../../app/resume';
import { useT } from '../../i18n/i18n';
import { currentProfile, useSaves } from '../../platform/host';
import { cx } from '../kit/format';
import { Icon } from '../kit/icons';
import { Button, IconButton, Panel } from '../kit/kit';
import { type JourneyOffer, journeyHub } from './journeys-view';
import { Stones } from './Rest';
import './journeys.css';

/** The first button takes the focus as the screen opens: Continue, else the expedition (Enter plays on). */
function focusFirst(el: HTMLElement | null): void {
  el?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
}

function Offer({ offer, onBegin }: { offer: JourneyOffer; onBegin: (id: string) => void }) {
  const t = useT();
  const quick = offer.kind === 'quick';
  return (
    <li>
      <button
        type="button"
        className={cx('ww-journey', !offer.open && 'ww-journey--locked')}
        data-testid={`journey-${offer.id}`}
        data-open={offer.open}
        disabled={!offer.open}
        onClick={() => onBegin(offer.id)}
      >
        <span className="ww-journey-icon">
          <Icon name={quick ? 'play' : 'expedition'} size={28} />
        </span>
        <span className="ww-journey-words">
          <span className="ww-journey-name">{t(offer.name)}</span>
          <span className="ww-journey-hint">
            {offer.open
              ? t(offer.hint)
              : offer.needs
                ? t(quick ? 'ui.journeys.locked' : 'ui.journeys.locked_expedition', { map: t(offer.needs) })
                : t('ui.journeys.locked_later')}
          </span>
        </span>
        <span className="ww-journey-maps">{t('ui.journeys.maps', { count: offer.maps })}</span>
      </button>
    </li>
  );
}

export default function Journeys() {
  const t = useT();
  const go = useFlow((s) => s.go);
  const begin = useFlow((s) => s.begin);
  const saved = useSaves((s) => s.journey);
  const at = resumeAt(saved);
  const hub = useMemo(() => journeyHub(JOURNEYS, currentProfile().maps, MAPS_BY_ID), []);
  const savedName =
    saved && Object.hasOwn(JOURNEYS_BY_ID, saved.journey) ? JOURNEYS_BY_ID[saved.journey]?.name : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') go('title');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  return (
    <section className="ww-screen ww-journeys" data-testid="journeys">
      <header className="ww-header">
        <IconButton
          icon="back"
          label={t('ui.common.back')}
          data-testid="journeys-back"
          onClick={() => go('title')}
        />
        <h2>{t('ui.journeys.heading')}</h2>
      </header>
      <div ref={focusFirst} className="ww-scroll ww-journeys-scroll">
        {saved && at ? (
          <Panel className="ww-journeys-saved">
            <Stones stones={stonesOf(at.of, at.at - 1)} label={t('ui.rest.progress', at)} />
            <p className="ww-label">{t('ui.journeys.saved')}</p>
            <h3 className="ww-journey-name">{savedName ? t(savedName) : null}</h3>
            <p className="ww-note" data-testid="resume-at">
              {t('ui.journeys.resume', at)}
            </p>
            <Button variant="primary" icon="play" wide data-testid="resume" onClick={resume}>
              {t('ui.journeys.continue')}
            </Button>
          </Panel>
        ) : null}
        <section className="ww-stack" aria-labelledby="journeys-long">
          <h3 className="ww-label" id="journeys-long">
            {t('ui.journeys.expedition')}
          </h3>
          <ul className="ww-journey-list">
            {hub.long.map((o) => (
              <Offer key={o.id} offer={o} onBegin={begin} />
            ))}
          </ul>
        </section>
        <section className="ww-stack" aria-labelledby="journeys-quick">
          <h3 className="ww-label" id="journeys-quick">
            {t('ui.journeys.quick')}
          </h3>
          <ul className="ww-journey-list">
            {hub.quick.map((o) => (
              <Offer key={o.id} offer={o} onBegin={begin} />
            ))}
          </ul>
        </section>
        {saved ? <p className="ww-note">{t('ui.journeys.sets_down')}</p> : null}
      </div>
    </section>
  );
}
