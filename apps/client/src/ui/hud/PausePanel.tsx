// The pause (docs/game/13-ui-ux.md#the-hud): the steps stop, a panel over the dimmed field offers Resume (focused, Esc
// or P too), Settings (over the field, back to the pause; Esc too) and Leave (the journey ends as left: the result
// screen, card M1.C4).
import type { ReactNode } from 'react';
import { useT } from '../../i18n/i18n';
import { Button, Panel } from '../kit/kit';
import { Settings } from '../screens/Settings';

/** The first button takes the focus on opening (Enter or Space presses it). */
function focusFirst(el: HTMLElement | null): void {
  el?.querySelector<HTMLButtonElement>('button')?.focus();
}

export interface PausePanelProps {
  /** The settings are open over the pause. */
  settings: boolean;
  onSettings(open: boolean): void;
  onResume(): void;
  onLeave(): void;
  /** More actions after Leave (development: Save a replay). */
  extra?: ReactNode;
}

export function PausePanel({ settings, onSettings, onResume, onLeave, extra }: PausePanelProps) {
  const t = useT();
  return (
    // Keyed by its view, so the first button of each takes the focus as it opens.
    <div
      key={settings ? 'settings' : 'pause'}
      ref={focusFirst}
      className="ww-hud-pause-layer"
      data-testid="pause-panel"
    >
      {settings ? (
        <Panel className="ww-hud-pause-panel ww-hud-pause-settings">
          <Settings onBack={() => onSettings(false)} />
        </Panel>
      ) : (
        <Panel className="ww-hud-pause-panel">
          <h2 className="ww-hud-pause-title">{t('ui.hud.paused')}</h2>
          <p className="ww-hud-pause-hint">{t('ui.hud.paused_hint')}</p>
          <div className="ww-hud-pause-actions">
            <Button variant="primary" icon="play" wide data-testid="resume" onClick={onResume}>
              {t('ui.hud.resume')}
            </Button>
            <Button
              variant="secondary"
              icon="settings"
              wide
              data-testid="pause-settings"
              onClick={() => onSettings(true)}
            >
              {t('ui.hud.settings')}
            </Button>
            <Button variant="secondary" icon="back" wide data-testid="leave" onClick={onLeave}>
              {t('ui.hud.leave')}
            </Button>
            {extra}
          </div>
        </Panel>
      )}
    </div>
  );
}
