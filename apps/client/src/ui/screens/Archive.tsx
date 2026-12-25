// The Living Archive (card M4.C3; docs/game/09-progression.md#the-living-archive, 13-ui-ux.md#screens): a permanent
// record of what the journeys have met, from the title. Its sections as tabs (the colossus, creatures, bosses, sites,
// resources, memories, each with how many are known); a section's entries as tiles, a known one with its icon and
// name, an unknown one as a silhouette; the chosen entry's words beside the tiles (below them on an upright phone): a
// known entry's own, an unknown one's how-to-find hint. A memory known replays here, its lines one by one (the memory's
// scene, card M4.C5, takes the replay over). What it reads: the profile's `archive` (archive-entries.ts). A lazy chunk:
// it reads the data.
import { ARCHIVE_SECTIONS, type ArchiveSection } from '@ww/shared/rules/archive';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFlow } from '../../app/flow';
import { useT } from '../../i18n/i18n';
import { currentProfile } from '../../platform/host';
import { cx } from '../kit/format';
import { ARCHIVE_ICONS, Icon } from '../kit/icons';
import { Button, IconButton, Panel } from '../kit/kit';
import { type ArchiveItem, archiveView } from './archive-entries';
import './archive.css';

/** A known memory's lines, one at a time: Next, then Close (Escape closes it). */
function Replay({ memory, onClose }: { memory: ArchiveItem; onClose(): void }) {
  const t = useT();
  const lines = memory.lines ?? [];
  const [at, setAt] = useState(0);
  const last = at >= lines.length - 1;
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => actions.current?.querySelector('button')?.focus(), []);
  return (
    <div className="ww-archive-replay" role="dialog" aria-modal="true" aria-labelledby="archive-replay-name">
      <Panel className="ww-archive-replay-panel">
        <p className="ww-label">{t('ui.archive.section.memories')}</p>
        <h3 id="archive-replay-name">{t(memory.name)}</h3>
        <p className="ww-archive-replay-line" data-testid="archive-replay-line" aria-live="polite">
          {lines[at] ? t(lines[at]) : ''}
        </p>
        <p className="ww-note">{t('ui.archive.line_of', { n: at + 1, total: lines.length })}</p>
        <div ref={actions} className="ww-row ww-archive-replay-actions">
          <Button
            variant="primary"
            icon={last ? 'back' : 'play'}
            data-testid="archive-replay-next"
            onClick={() => (last ? onClose() : setAt(at + 1))}
          >
            {t(last ? 'ui.archive.close' : 'ui.archive.next')}
          </Button>
          {last ? null : (
            <Button variant="quiet" data-testid="archive-replay-close" onClick={onClose}>
              {t('ui.archive.close')}
            </Button>
          )}
        </div>
      </Panel>
    </div>
  );
}

export default function Archive() {
  const t = useT();
  const go = useFlow((s) => s.go);
  const view = useMemo(() => archiveView(currentProfile().archive), []);
  const [section, setSection] = useState<ArchiveSection>('colossus');
  const [picked, setPicked] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);
  const detail = useRef<HTMLDivElement>(null);
  const back = useCallback(() => go('title'), [go]);

  const { items } = view[section];
  const chosen = items.find((i) => i.id === picked) ?? items[0];
  const all = ARCHIVE_SECTIONS.reduce((n, s) => n + view[s].items.length, 0);
  const known = ARCHIVE_SECTIONS.reduce((n, s) => n + view[s].known, 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (replaying) setReplaying(false);
      else back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back, replaying]);

  const open = (s: ArchiveSection) => {
    setSection(s);
    setPicked(null);
  };
  const pick = (id: string) => {
    setPicked(id);
    // On an upright phone the words stand below the tiles: bring them into view.
    requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'nearest' }));
  };
  const name = (item: ArchiveItem, n: number) =>
    item.known ? t(item.name) : t('ui.archive.unknown_entry', { n: n + 1 });

  return (
    <section className="ww-screen ww-archive" data-testid="archive" data-section={section}>
      <header className="ww-header">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="archive-back" onClick={back} />
        <h2>{t('ui.archive.heading')}</h2>
        <span className="ww-note ww-archive-count" data-testid="archive-count">
          {t('ui.archive.count', { known, total: all })}
        </span>
      </header>
      <div className="ww-scroll ww-archive-scroll">
        <div className="ww-archive-body">
          <div className="ww-archive-main">
            <fieldset className="ww-archive-tabs">
              <legend className="ww-archive-legend">{t('ui.archive.sections')}</legend>
              {ARCHIVE_SECTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="ww-archive-tab"
                  data-testid={`archive-tab-${s}`}
                  aria-pressed={section === s}
                  aria-label={t('ui.archive.tab', {
                    section: t(`ui.archive.section.${s}`),
                    known: view[s].known,
                    total: view[s].items.length,
                  })}
                  onClick={() => open(s)}
                >
                  <Icon name={ARCHIVE_ICONS[s]} size={20} />
                  <span className="ww-archive-tab-name">{t(`ui.archive.section.${s}`)}</span>
                  <span className="ww-archive-tab-count">
                    {view[s].known}/{view[s].items.length}
                  </span>
                </button>
              ))}
            </fieldset>
            <ul className="ww-archive-entries" data-testid="archive-entries">
              {items.map((item, n) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={cx('ww-archive-entry', !item.known && 'ww-archive-entry--unknown')}
                    data-testid={`archive-entry-${item.id}`}
                    data-known={item.known}
                    aria-pressed={chosen?.id === item.id}
                    aria-label={item.known ? undefined : name(item, n)}
                    onClick={() => pick(item.id)}
                  >
                    <span className="ww-archive-entry-icon">
                      <Icon name={item.icon} size={32} />
                    </span>
                    <span className="ww-archive-entry-name">{item.known ? t(item.name) : '?'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {chosen ? (
            <div ref={detail} className="ww-archive-side">
              <Panel className="ww-archive-detail">
                <div
                  className="ww-archive-detail-head"
                  data-testid="archive-detail"
                  data-entry={chosen.id}
                  data-known={chosen.known}
                >
                  <span
                    className={cx('ww-archive-detail-icon', !chosen.known && 'ww-archive-entry--unknown')}
                  >
                    <Icon name={chosen.icon} size={48} />
                  </span>
                  <div>
                    <p className="ww-label">{t(`ui.archive.section.${section}`)}</p>
                    <h3 className="ww-archive-detail-name">
                      {chosen.known ? t(chosen.name) : t('ui.archive.unknown')}
                    </h3>
                  </div>
                </div>
                <p className="ww-archive-detail-text" data-testid="archive-detail-text">
                  {chosen.known ? t(chosen.hint) : t(`ui.archive.hint.${section}`)}
                </p>
                {chosen.colossus ? (
                  <p className="ww-note" data-testid="archive-built">
                    {t('ui.archive.built', { count: view.colossus.known - 1, total: items.length - 1 })}
                  </p>
                ) : null}
                {section === 'memories' && chosen.known ? (
                  <Button
                    variant="primary"
                    icon="memory"
                    data-testid="archive-replay"
                    onClick={() => setReplaying(true)}
                  >
                    {t('ui.archive.replay')}
                  </Button>
                ) : null}
              </Panel>
            </div>
          ) : null}
        </div>
      </div>
      {replaying && chosen?.lines ? <Replay memory={chosen} onClose={() => setReplaying(false)} /> : null}
    </section>
  );
}
