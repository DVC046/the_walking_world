// The result (docs/game/13-ui-ux.md#screens, docs/game/10-journey.md#ending-a-journey): how the journey ended in the
// game's voice (completed, fallen, left; one sentence says what happened), what it counted (Hollow defeated, the time
// walked, the lifts, the zones broken), the colossus's state (its vitality and its zones), then Again or the title.
// Materials, Archive entries and memories join it with the cards that bring them (M2, M4). Presentational: the flow
// store holds the result (app/flow.ts, written by game/result.ts).
import { useEffect, useRef } from 'react';
import { type JourneyResult, useFlow } from '../../app/flow';
import { useT } from '../../i18n/i18n';
import { ZoneIcon } from '../hud/ZoneIcon';
import { Button, Meter, Panel } from '../kit/kit';
import './result.css';

/** The heading and the one sentence of a result (text keys). */
export function resultWords(r: Pick<JourneyResult, 'outcome' | 'fell'>): { heading: string; line: string } {
  const kind = r.outcome === 'fallen' ? `fallen_${r.fell ?? 'colossus'}` : r.outcome;
  return { heading: `ui.result.${kind}`, line: `ui.result.${kind}_line` };
}

/** Whole seconds as minutes and two-digit seconds. */
export function clock(seconds: number): { minutes: number; seconds: string } {
  const s = Math.max(0, Math.floor(seconds));
  return { minutes: Math.floor(s / 60), seconds: String(s % 60).padStart(2, '0') };
}

export function Result() {
  const t = useT();
  const r = useFlow((s) => s.result);
  const begin = useFlow((s) => s.begin);
  const go = useFlow((s) => s.go);
  const actions = useRef<HTMLDivElement>(null);
  // Again takes the focus (Enter plays on).
  useEffect(() => actions.current?.querySelector<HTMLButtonElement>('button')?.focus(), []);

  const words = r ? resultWords(r) : null;
  return (
    <section className="ww-screen ww-result" data-outcome={r?.outcome ?? ''} data-testid="result">
      <div className="ww-scroll">
        <Panel className="ww-result-panel">
          {r?.map ? <p className="ww-label">{t(r.map)}</p> : null}
          {words ? (
            <>
              <h2 className="ww-result-heading" data-testid="result-heading">
                {t(words.heading)}
              </h2>
              <p className="ww-result-line">{t(words.line)}</p>
            </>
          ) : null}
          {r ? (
            <>
              <dl className="ww-result-counts">
                <div>
                  <dt>{t('ui.result.defeated')}</dt>
                  <dd data-testid="result-defeated">{r.defeated}</dd>
                </div>
                <div>
                  <dt>{t('ui.result.time')}</dt>
                  <dd>{t('ui.result.clock', clock(r.seconds))}</dd>
                </div>
                <div>
                  <dt>{t('ui.result.lifted')}</dt>
                  <dd>{r.lifted}</dd>
                </div>
                <div>
                  <dt>{t('ui.result.zones_broken')}</dt>
                  <dd>{r.zonesBroken}</dd>
                </div>
              </dl>
              <div className="ww-stack">
                <Meter
                  label={t('ui.result.vitality')}
                  value={r.vitality}
                  max={r.maxVitality}
                  tone="vitality"
                />
                <ul className="ww-result-zones" aria-label={t('ui.result.zones')}>
                  {r.zones.map((z) => {
                    const name = t(`zone.${z.zone}`);
                    return (
                      <li key={z.zone} data-broken={z.broken ? '' : undefined}>
                        <ZoneIcon zone={z.zone} broken={z.broken} />
                        <span>
                          {t(z.broken ? 'ui.hud.zone_broken' : 'ui.hud.zone_whole', { zone: name })}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </>
          ) : null}
          <div ref={actions} className="ww-result-actions">
            <Button variant="primary" icon="expedition" wide data-testid="again" onClick={begin}>
              {t('ui.result.again')}
            </Button>
            <Button variant="secondary" icon="back" wide data-testid="to-title" onClick={() => go('title')}>
              {t('ui.result.title')}
            </Button>
          </div>
        </Panel>
      </div>
    </section>
  );
}
