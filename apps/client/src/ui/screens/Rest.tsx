// The rest between maps (card M3.C1; docs/game/10-journey.md#between-maps, 13-ui-ux.md#the-sanctuary): the safe
// transition. It fades in from the map's end on the colossus resting (rendering/rest/, a lazy chunk), with the journey's
// maps as stones, the map just crossed and what it counted (Hollow defeated, the time, the sites found, what was
// gathered), the colossus's vitality as it will start the next map, the next map's name, Continue, and Leave. The
// sanctuary (card M4.C2) opens from it. Presentational: the flow store holds the view (game/journey.ts).
import { lazy, Suspense } from 'react';
import { type Stone, useFlow } from '../../app/flow';
import { useT } from '../../i18n/i18n';
import type { Sky } from '../../rendering/materials/sky';
import { type IconName, isIconName } from '../kit/icons';
import { Button, Chip, Meter, Panel } from '../kit/kit';
import { clock } from './Result';
import './rest.css';

const RestCanvas = lazy(() => import('../../rendering/rest/RestCanvas'));

/** Continue takes the focus as the screen opens (Enter walks on). */
function focusFirst(el: HTMLElement | null): void {
  el?.querySelector<HTMLButtonElement>('button')?.focus();
}

/** The journey's maps as stones: the ones crossed lit, the next one marked, the rest unlit. */
export function Stones({ stones, label }: { stones: readonly Stone[]; label: string }) {
  return (
    <ol className="ww-stones" aria-label={label} data-testid="rest-stones">
      {stones.map((stone, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the stones are the journey's maps in order, fixed for it
        <li key={i} data-stone={stone} />
      ))}
    </ol>
  );
}

export function Rest() {
  const t = useT();
  const r = useFlow((s) => s.rest);
  const carryOn = useFlow((s) => s.carryOn);
  const finish = useFlow((s) => s.finish);
  const go = useFlow((s) => s.go);
  const at = r ? r.stones.indexOf('next') + 1 : 0;

  return (
    <section className="ww-rest" data-testid="rest">
      <div className="ww-rest-stage">
        <Suspense fallback={null}>
          <RestCanvas sky={r?.sky as Sky | undefined} />
        </Suspense>
      </div>
      <div className="ww-rest-scroll">
        {r ? (
          <Panel className="ww-rest-panel">
            <Stones stones={r.stones} label={t('ui.rest.progress', { at, of: r.stones.length })} />
            <p className="ww-label">{t(r.map)}</p>
            <h2 className="ww-rest-heading">{t('ui.rest.heading')}</h2>
            <p className="ww-rest-line">{t('ui.rest.line')}</p>
            <dl className="ww-result-counts">
              <div>
                <dt>{t('ui.result.defeated')}</dt>
                <dd data-testid="rest-defeated">{r.defeated}</dd>
              </div>
              <div>
                <dt>{t('ui.result.time')}</dt>
                <dd>{t('ui.result.clock', clock(r.seconds))}</dd>
              </div>
              <div>
                <dt>{t('ui.rest.found')}</dt>
                <dd>{r.found}</dd>
              </div>
            </dl>
            {r.materials.length ? (
              <div className="ww-rest-gathered">
                <span className="ww-label">{t('ui.rest.gathered')}</span>
                <div className="ww-row">
                  {r.materials.map((m) => (
                    <Chip
                      key={m.id}
                      icon={(isIconName(m.icon) ? m.icon : 'gather') as IconName}
                      value={m.count}
                      label={`${t(m.name)}: ${m.count}`}
                    />
                  ))}
                </div>
              </div>
            ) : null}
            <Meter label={t('ui.rest.vitality')} value={r.vitality} max={r.maxVitality} tone="vitality" />
            <p className="ww-rest-next">
              <span className="ww-label">{t('ui.rest.next')}</span>
              <strong data-testid="rest-next">{t(r.next)}</strong>
            </p>
            <div ref={focusFirst} className="ww-result-actions">
              <Button variant="primary" icon="play" wide data-testid="continue" onClick={carryOn}>
                {t('ui.rest.continue')}
              </Button>
              <Button icon="colossus" wide data-testid="open-sanctuary" onClick={() => go('sanctuary')}>
                {t('ui.rest.sanctuary')}
              </Button>
              <Button
                variant="quiet"
                icon="back"
                wide
                data-testid="rest-leave"
                onClick={() => finish(r.left)}
              >
                {t('ui.rest.leave')}
              </Button>
            </div>
          </Panel>
        ) : null}
      </div>
    </section>
  );
}
