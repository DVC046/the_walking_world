// Settings: the language for now (docs/game/13-ui-ux.md#screens). Sound, quality, motion, controls
// and vibration arrive with card M5.C2. The pause opens it over the field (`onBack` back to the pause); else it is a
// screen of its own, back to the title.
import { useFlow } from '../../app/flow';
import { languageOptions, useI18n, useT } from '../../i18n/i18n';
import { useSettings } from '../../settings/settings';
import { IconButton, Option, Panel } from '../kit/kit';

export function Settings({ onBack }: { onBack?: () => void } = {}) {
  const t = useT();
  const go = useFlow((s) => s.go);
  const { setLocale } = useI18n();
  const chosen = useSettings((s) => s.language);

  return (
    <section className="ww-screen" data-testid="settings">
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
        <div className="ww-stack">
          <p className="ww-label" id="settings-language">
            {t('ui.settings.language')}
          </p>
          <div className="ww-options" role="radiogroup" aria-labelledby="settings-language">
            <Option
              label={t('ui.settings.language_auto')}
              checked={chosen === null}
              onSelect={() => setLocale(null)}
            />
            {languageOptions().map((option) => (
              <Option
                key={option.code}
                label={option.nativeName}
                checked={chosen === option.code}
                onSelect={() => setLocale(option.code)}
              />
            ))}
          </div>
        </div>
        <Panel>
          <p className="ww-note">{t('ui.settings.about', { version: __APP_VERSION__ })}</p>
        </Panel>
      </div>
    </section>
  );
}
