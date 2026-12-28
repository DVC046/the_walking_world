// The website (docs/systems/site.md): the game's home page at `/`, before the game's title at `/play/`. The
// Compendium's paintings alive on WebGL, the loop, the six powers, the Hollow, the three maps, the mystery, the
// Archive, why play, the road ahead, the questions and the last call. It scrolls inside its own box (the shell never
// scrolls); every call to play is a real link to `/play/` that the page follows without a reload.
import { type MouseEvent, useRef } from 'react';
import { GAME_PATH } from '../../app/flow';
import { enterGame } from '../../app/route';
import { useT } from '../../i18n/i18n';
import { Icon } from '../kit/icons';
import { hasArt } from './art';
import { useSiteEffects } from './effects';
import { LivingArt } from './LivingArt';
import { LOOKS } from './looks';
import { Archive, Faq, Foes, Loop, Maps, Memory, Pillars, Powers, Road } from './sections';
import './site.css';
import './site-sections.css';

const NAV = [
  ['loop', 'site.bar.loop'],
  ['powers', 'site.bar.powers'],
  ['hollow', 'site.bar.hollow'],
  ['maps', 'site.bar.maps'],
  ['faq', 'site.bar.faq'],
] as const;

/** A link into the game: `/play/` for a new tab or a crawler, the game at once for a plain click. */
export function PlayLink({
  className = '',
  label,
  testId,
}: {
  className?: string;
  label: string;
  testId?: string;
}) {
  const follow = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    enterGame();
  };
  return (
    <a className={`site-cta ${className}`} href={GAME_PATH} onClick={follow} data-testid={testId}>
      <Icon name="play" size={22} />
      <span>{label}</span>
    </a>
  );
}

export default function Site() {
  const t = useT();
  const scroller = useRef<HTMLDivElement>(null);
  useSiteEffects(scroller);
  return (
    <div className="site" ref={scroller} data-testid="site" id="site-top">
      <a className="site-skip" href="#site-content">
        {t('site.skip')}
      </a>
      <div className="site-progress" aria-hidden="true" />
      <header className="site-bar">
        <a className="site-bar__home" href="#site-top" aria-label={t('site.bar.home')}>
          <img src="/icons/icon.svg" alt="" width={36} height={36} />
          <span className="site-bar__name">{t('ui.title.name')}</span>
        </a>
        <nav className="site-bar__nav" aria-label={t('site.bar.nav')}>
          {NAV.map(([id, key]) => (
            <a key={id} href={`#site-${id}`}>
              {t(key)}
            </a>
          ))}
        </nav>
        <PlayLink className="site-cta--small" label={t('site.play')} testId="site-bar-play" />
      </header>

      <section className="site-hero" aria-labelledby="site-hero-title">
        {hasArt('web_key_art') ? (
          <LivingArt
            id="web_key_art"
            upright={hasArt('web_key_art_portrait') ? 'web_key_art_portrait' : undefined}
            look={LOOKS.hero}
            focus={[0.68, 0.5]}
            priority
            className="site-hero__art"
          />
        ) : null}
        <div className="site-hero__shade" aria-hidden="true" />
        <div className="site-hero__words">
          <p className="site-eyebrow site-rise">{t('ui.title.eyebrow')}</p>
          <h1 id="site-hero-title" className="site-hero__title site-rise">
            {t('ui.title.name')}
          </h1>
          <p className="site-hero__tagline site-rise">{t('ui.title.tagline')}</p>
          <p className="site-hero__pitch site-rise">{t('site.hero.pitch')}</p>
          <div className="site-hero__calls site-rise">
            <PlayLink className="site-cta--lead" label={t('site.hero.play')} testId="site-play" />
            <a className="site-cta site-cta--quiet" href="#site-loop">
              {t('site.hero.how')}
            </a>
          </div>
          <ul className="site-hero__facts site-rise">
            <li>
              <Icon name="expedition" size={18} />
              {t('site.hero.fact.length')}
            </li>
            <li>
              <Icon name="compass" size={18} />
              {t('site.hero.fact.thumb')}
            </li>
            <li>
              <Icon name="wake" size={18} />
              {t('site.hero.fact.offline')}
            </li>
          </ul>
        </div>
        <a className="site-hero__scroll" href="#site-content">
          <span>{t('site.hero.scroll')}</span>
          <span className="site-hero__chevron" aria-hidden="true" />
        </a>
      </section>

      <div id="site-content" className="site-content" tabIndex={-1}>
        <Loop />
        <Powers />
        <Foes />
        <Maps />
        <Memory />
        <Archive />
        <Pillars />
        <Road />
        <Faq />
      </div>

      <section className="site-finale" aria-labelledby="site-finale-title">
        {hasArt('web_finale') ? (
          <LivingArt id="web_finale" look={LOOKS.finale} sizes="100vw" className="site-finale__art" />
        ) : null}
        <div className="site-finale__shade" aria-hidden="true" />
        <div className="site-finale__words reveal">
          <h2 id="site-finale-title" className="site-title">
            {t('site.finale.title')}
          </h2>
          <p className="site-lead">{t('site.finale.text')}</p>
          <PlayLink className="site-cta--lead" label={t('site.hero.play')} testId="site-finale-play" />
        </div>
      </section>

      <footer className="site-footer">
        <img src="/icons/icon.svg" alt="" width={44} height={44} />
        <p className="site-footer__name">{t('ui.title.name')}</p>
        <p>{t('site.footer.line')}</p>
        <p className="site-footer__small">
          <a href="#site-top">{t('site.footer.top')}</a>
          <span>{t('ui.status.version', { version: __APP_VERSION__ })}</span>
          <span>{t('site.footer.rights')}</span>
        </p>
      </footer>
    </div>
  );
}
