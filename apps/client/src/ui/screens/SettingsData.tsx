// The settings' progress section (card M5.C2, docs/systems/host.md#in-the-client): a quiet notice when the profile is
// not saved or something was set aside (`useSaves`), the profile exported to a file, a file imported in its place, and
// a reset behind a typed word; the first journey's lessons shown again (card M5.C5). An imported or reset profile's settings, language and awakening are taken over at once.
import type { Imported } from '@ww/host';
import { useRef, useState } from 'react';
import { useFlow } from '../../app/flow';
import { useI18n, useT } from '../../i18n/i18n';
import { downloadProfile, forgetLessons, importProfile, resetProfile, useSaves } from '../../platform/host';
import { adoptSettings } from '../../settings/settings';
import { Button } from '../kit/kit';

/** What the player should know of the saves, or nothing when the profile is saved and whole. */
export function saveNotice(saves: { saved: boolean; problem: string | null }): string | null {
  if (saves.problem) return `ui.saves.${saves.problem}`;
  return saves.saved ? null : 'ui.saves.unsaved';
}

export function SettingsData() {
  const t = useT();
  const { setLocale } = useI18n();
  const notice = useSaves((s) => saveNotice(s));
  const problem = useSaves((s) => s.problem ?? (s.saved ? 'saved' : 'unsaved'));
  const file = useRef<HTMLInputElement>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const word = t('ui.settings.reset_word');

  const adopt = (answer: Imported, done: string) => {
    if (!answer.ok) {
      setSaid(answer.reason === 'newer' ? 'ui.settings.import_newer' : 'ui.settings.import_unreadable');
      return;
    }
    adoptSettings(answer.profile.settings);
    setLocale(answer.profile.settings.language);
    useFlow.setState({ awakened: answer.profile.awakening });
    setSaid(done);
  };

  return (
    <section className="ww-stack" aria-labelledby="settings-data" data-testid="settings-data">
      <h3 className="ww-label" id="settings-data">
        {t('ui.settings.data')}
      </h3>
      {notice ? (
        <p
          className="ww-note ww-settings-notice"
          role="status"
          data-testid="save-notice"
          data-problem={problem}
        >
          {t(notice)}
        </p>
      ) : null}
      <div className="ww-row">
        <Button data-testid="export-profile" onClick={() => void downloadProfile()}>
          {t('ui.settings.export')}
        </Button>
        <Button data-testid="import-profile" onClick={() => file.current?.click()}>
          {t('ui.settings.import')}
        </Button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          data-testid="import-file"
          onChange={(e) => {
            const chosen = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (chosen) void importProfile(chosen).then((answer) => adopt(answer, 'ui.settings.imported'));
          }}
        />
      </div>
      <div className="ww-row">
        <Button
          data-testid="lessons-again"
          onClick={() => void forgetLessons().then(() => setSaid('ui.settings.lessons_again_done'))}
        >
          {t('ui.settings.lessons_again')}
        </Button>
      </div>
      <p className="ww-note">{t('ui.settings.reset_note', { word })}</p>
      <div className="ww-row">
        <input
          className="ww-settings-field"
          aria-label={t('ui.settings.reset_field')}
          value={typed}
          autoComplete="off"
          spellCheck={false}
          data-testid="reset-word"
          onChange={(e) => setTyped(e.currentTarget.value)}
        />
        <Button
          data-testid="reset-profile"
          disabled={typed.trim().toLocaleUpperCase() !== word.toLocaleUpperCase()}
          onClick={() => {
            setTyped('');
            void resetProfile().then((answer) => adopt(answer, 'ui.settings.reset_done'));
          }}
        >
          {t('ui.settings.reset_confirm')}
        </Button>
      </div>
      {said ? (
        <p className="ww-note" role="status" data-testid="data-said">
          {t(said)}
        </p>
      ) : null}
    </section>
  );
}
