// Settings (docs/game/13-ui-ux.md#settings, card M5.C2): sound, controls, display and comfort, the language, the
// playtest numbers with the list of what they send (card M5.D3), and the player's progress (SettingsData.tsx). Each change is kept at once (settings/settings.ts) and seen at once: the mix,
// the root's text size and motion, the play screen's controls and warnings. The pause opens it over the field
// (`onBack` back to the pause); else it is a screen of its own, back to the title.
import type { Settings as SettingsShape } from '@ww/shared/schemas';
import { useFlow } from '../../app/flow';
import { languageOptions, useI18n, useT } from '../../i18n/i18n';
import { metricsAddress } from '../../platform/metrics';
import { updateSettings, useSettings } from '../../settings/settings';
import { IconButton, Option, Panel, Slider, Toggle } from '../kit/kit';
import { SettingsData } from './SettingsData';
import './settings.css';

interface ChoicesProps<V extends string> {
  /** The group's id and test id: `settings-<id>`. */
  id: string;
  label: string;
  value: V;
  options: readonly { value: V; label: string }[];
  onSelect(value: V): void;
}

/** A single choice among a few short ones, side by side. */
function Choices<V extends string>({ id, label, value, options, onSelect }: ChoicesProps<V>) {
  return (
    <div className="ww-stack">
      <p className="ww-label" id={`settings-${id}`}>
        {label}
      </p>
      <div
        className="ww-options ww-settings-choices"
        role="radiogroup"
        aria-labelledby={`settings-${id}`}
        data-testid={`settings-${id}`}
      >
        {options.map((o) => (
          <Option
            key={o.value}
            label={o.label}
            checked={value === o.value}
            onSelect={() => onSelect(o.value)}
          />
        ))}
      </div>
    </div>
  );
}

export function Settings({ onBack }: { onBack?: () => void } = {}) {
  const t = useT();
  const go = useFlow((s) => s.go);
  const { setLocale } = useI18n();
  const s = useSettings();
  const volume = (bus: keyof SettingsShape['volumes']) => (v: number) =>
    updateSettings({ volumes: { ...s.volumes, [bus]: v } });

  return (
    <section className="ww-screen ww-settings" data-testid="settings">
      <header className="ww-header">
        <IconButton
          icon="back"
          label={t('ui.common.back')}
          data-testid="back"
          onClick={onBack ?? (() => go('title'))}
        />
        <h2>{t('ui.settings.title')}</h2>
      </header>
      <div className="ww-scroll">
        <section className="ww-stack" aria-labelledby="settings-sound" data-testid="settings-sound">
          <h3 className="ww-label" id="settings-sound">
            {t('ui.settings.sound')}
          </h3>
          <Slider label={t('ui.settings.music')} value={s.volumes.music} onChange={volume('music')} />
          <Slider label={t('ui.settings.effects')} value={s.volumes.effects} onChange={volume('effects')} />
          <Slider
            label={t('ui.settings.colossus')}
            value={s.volumes.colossus}
            onChange={volume('colossus')}
          />
          <Toggle
            label={t('ui.settings.mute')}
            checked={s.muted}
            onChange={(muted) => updateSettings({ muted })}
          />
        </section>

        <section className="ww-stack" aria-labelledby="settings-controls">
          <h3 className="ww-label" id="settings-controls">
            {t('ui.settings.controls')}
          </h3>
          <Choices
            id="stick"
            label={t('ui.settings.stick')}
            value={s.stick}
            options={[
              { value: 'left', label: t('ui.settings.stick_left') },
              { value: 'right', label: t('ui.settings.stick_right') },
            ]}
            onSelect={(stick) => updateSettings({ stick })}
          />
          <Choices
            id="mark"
            label={t('ui.settings.mark')}
            value={s.mark}
            options={[
              { value: 'drag', label: t('ui.settings.mark_drag') },
              { value: 'tap', label: t('ui.settings.mark_tap') },
            ]}
            onSelect={(mark) => updateSettings({ mark })}
          />
          <Choices
            id="aim"
            label={t('ui.settings.aim')}
            value={s.aim}
            options={[
              { value: 'normal', label: t('ui.settings.aim_normal') },
              { value: 'strong', label: t('ui.settings.aim_strong') },
            ]}
            onSelect={(aim) => updateSettings({ aim })}
          />
        </section>

        <section className="ww-stack" aria-labelledby="settings-comfort">
          <h3 className="ww-label" id="settings-comfort">
            {t('ui.settings.comfort')}
          </h3>
          <Toggle
            label={t('ui.settings.shake')}
            checked={s.shake}
            onChange={(shake) => updateSettings({ shake })}
          />
          <Toggle
            label={t('ui.settings.motion')}
            checked={s.reducedMotion}
            onChange={(reducedMotion) => updateSettings({ reducedMotion })}
          />
          <Toggle
            label={t('ui.settings.patterns')}
            checked={s.patterns}
            onChange={(patterns) => updateSettings({ patterns })}
          />
          <p className="ww-note">{t('ui.settings.patterns_note')}</p>
          <Choices
            id="text"
            label={t('ui.settings.text')}
            value={s.text}
            options={[
              { value: 'normal', label: t('ui.settings.text_normal') },
              { value: 'large', label: t('ui.settings.text_large') },
              { value: 'larger', label: t('ui.settings.text_larger') },
            ]}
            onSelect={(text) => updateSettings({ text })}
          />
        </section>

        <section className="ww-stack" aria-labelledby="settings-language">
          <h3 className="ww-label" id="settings-language">
            {t('ui.settings.language')}
          </h3>
          <div className="ww-options" role="radiogroup" aria-labelledby="settings-language">
            <Option
              label={t('ui.settings.language_auto')}
              checked={s.language === null}
              onSelect={() => setLocale(null)}
            />
            {languageOptions().map((option) => (
              <Option
                key={option.code}
                label={option.nativeName}
                checked={s.language === option.code}
                onSelect={() => setLocale(option.code)}
              />
            ))}
          </div>
        </section>

        <section className="ww-stack" aria-labelledby="settings-metrics" data-testid="settings-metrics">
          <h3 className="ww-label" id="settings-metrics">
            {t('ui.settings.metrics_heading')}
          </h3>
          <Toggle
            label={t('ui.settings.metrics')}
            checked={s.metrics}
            onChange={(metrics) => updateSettings({ metrics })}
          />
          <p className="ww-note">{t('ui.settings.metrics_sent')}</p>
          {metricsAddress() ? null : <p className="ww-note">{t('ui.settings.metrics_unset')}</p>}
        </section>

        <SettingsData />

        <Panel>
          <p className="ww-note">{t('ui.settings.about', { version: __APP_VERSION__ })}</p>
        </Panel>
      </div>
    </section>
  );
}
