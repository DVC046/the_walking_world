// The interface kit (development: `/?gallery`): every piece on one page, so a change to the kit is
// checked in one screenshot (e2e `ui-gallery`). A new kit piece is added here in the same change. The
// boon cards read the content registry: names and lines come from data and locale keys.
import { BOONS } from '@ww/game-data';
import { useState } from 'react';
import { useFlow } from '../../app/flow';
import { useT } from '../../i18n/i18n';
import { ICON_NAMES, Icon, isIconName } from '../kit/icons';
import { BoonCard, Button, Chip, IconButton, Meter, Panel, SkillButton, Slider, Toggle } from '../kit/kit';
import { LessonArrow, LessonLine } from '../kit/LessonLine';
import { GallerySounds } from './GallerySounds';

export default function Gallery() {
  const t = useT();
  const go = useFlow((s) => s.go);
  const [motion, setMotion] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [stick, setStick] = useState(true);
  const [selected, setSelected] = useState(BOONS[0]?.id ?? '');

  return (
    <section className="ww-screen">
      <header className="ww-header">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={() => go('title')} />
        <h2>{t('ui.gallery.title')}</h2>
      </header>
      <div className="ww-scroll">
        <div className="ww-stack" data-piece="buttons">
          <p className="ww-label">{t('ui.gallery.buttons')}</p>
          <Button variant="primary" wide icon="expedition">
            {t('ui.gallery.primary')}
          </Button>
          <div className="ww-row">
            <Button icon="archive">{t('ui.gallery.secondary')}</Button>
            <Button variant="quiet">{t('ui.gallery.quiet')}</Button>
            <Button disabled>{t('ui.gallery.disabled')}</Button>
            <IconButton icon="info" label={t('ui.gallery.info')} />
          </div>
        </div>

        <div className="ww-stack" data-piece="chips">
          <p className="ww-label">{t('ui.gallery.chips')}</p>
          <div className="ww-row">
            <Chip icon="ashstone" value={140} label={t('ui.gallery.chip_ashstone')} />
            <Chip icon="discovery" value={2} target={3} label={t('ui.gallery.chip_discoveries')} />
            <Chip icon="compass" value={38} label={t('ui.gallery.chip_distance')} tone="warn" />
          </div>
        </div>

        <div className="ww-stack" data-piece="meters">
          <p className="ww-label">{t('ui.gallery.meters')}</p>
          <Meter label={t('ui.gallery.meter_health')} value={72} max={100} tone="health" />
          <Meter label={t('ui.gallery.meter_vitality')} value={2380} max={3000} tone="vitality" />
          <Meter label={t('ui.gallery.meter_energy')} value={55} max={100} tone="energy" />
          <Meter label={t('ui.gallery.meter_danger')} value={9} max={10} tone="danger" />
        </div>

        <div className="ww-stack" data-piece="panels">
          <p className="ww-label">{t('ui.gallery.panels')}</p>
          <Panel>
            <p>{t('ui.gallery.panel_text')}</p>
          </Panel>
        </div>

        <div className="ww-stack" data-piece="lessons">
          <p className="ww-label">{t('ui.gallery.lessons')}</p>
          <LessonLine text={t('lesson.mark.text')} skipLabel={t('ui.lessons.skip')} />
          <div className="ww-row">
            <LessonArrow className="ww-lesson-arrow--still" />
            <LessonArrow className="ww-lesson-arrow--still" angle={-Math.PI / 2} />
          </div>
        </div>

        <div className="ww-stack" data-piece="boons">
          <p className="ww-label">{t('ui.gallery.boons')}</p>
          <div className="ww-cards">
            {BOONS.slice(0, 6).map((b, i) => (
              <BoonCard
                key={b.id}
                target={b.target}
                targetLabel={t(`ui.boon.target.${b.target}`)}
                rarity={b.rarity}
                rarityLabel={t(`ui.rarity.${b.rarity}`)}
                icon={isIconName(b.icon) ? b.icon : 'info'}
                name={t(b.name)}
                blurb={t(b.blurb)}
                {...(i === 1 ? { rank: 'II' } : {})}
                selected={selected === b.id}
                onSelect={() => setSelected(b.id)}
              />
            ))}
          </div>
        </div>

        <div className="ww-stack" data-piece="skills">
          <p className="ww-label">{t('ui.gallery.skills')}</p>
          <div className="ww-row">
            <SkillButton icon="dash" label={t('skill.dash.name')} />
            <SkillButton icon="burst" label={t('skill.arc_burst.name')} cooldown={0.6} />
            <SkillButton icon="mark" size="lg" label={t('skill.guardians_mark.name')} look="armed" />
            <SkillButton icon="mark" size="lg" label={t('skill.guardians_mark.name')} look="blocked" />
          </div>
        </div>

        <div className="ww-stack" data-piece="toggles">
          <p className="ww-label">{t('ui.gallery.toggles')}</p>
          <Toggle label={t('ui.gallery.toggle_motion')} checked={motion} onChange={setMotion} />
          <Toggle label={t('ui.gallery.toggle_stick')} checked={stick} onChange={setStick} />
          <Slider label={t('ui.settings.music')} value={volume} onChange={setVolume} />
        </div>

        <div className="ww-stack" data-piece="icons">
          <p className="ww-label">{t('ui.gallery.icons')}</p>
          {[24, 48].map((size) => (
            <div key={size} className="ww-gallery-icons" data-size={size}>
              {ICON_NAMES.map((name) => (
                <span key={name} className="ww-gallery-icon" data-icon={name}>
                  <Icon name={name} size={size} />
                </span>
              ))}
            </div>
          ))}
        </div>

        <GallerySounds />
      </div>
    </section>
  );
}
