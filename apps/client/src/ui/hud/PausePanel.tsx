// The pause (docs/game/13-ui-ux.md#the-hud): the steps stop, a panel over the dimmed field offers Resume (focused, Esc
// or P too) and Leave (to the title for now; the journey's "left" record comes with M1.C4).
import { useEffect, useRef } from 'react';
import { useT } from '../../i18n/i18n';
import { Button, Panel } from '../kit/kit';

/** Resume takes the focus on opening (Enter or Space resumes). */
function focusFirst(el: HTMLElement | null): void {
  el?.querySelector<HTMLButtonElement>('button')?.focus();
}

export function PausePanel({ onResume, onLeave }: { onResume(): void; onLeave(): void }) {
  const t = useT();
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => focusFirst(layer.current), []);
  return (
    <div ref={layer} className="ww-hud-pause-layer" data-testid="pause-panel">
      <Panel className="ww-hud-pause-panel">
        <h2 className="ww-hud-pause-title">{t('ui.hud.paused')}</h2>
        <p className="ww-hud-pause-hint">{t('ui.hud.paused_hint')}</p>
        <div className="ww-hud-pause-actions">
          <Button variant="primary" icon="play" wide data-testid="resume" onClick={onResume}>
            {t('ui.hud.resume')}
          </Button>
          <Button variant="secondary" icon="back" wide data-testid="leave" onClick={onLeave}>
            {t('ui.hud.leave')}
          </Button>
        </div>
      </Panel>
    </div>
  );
}
