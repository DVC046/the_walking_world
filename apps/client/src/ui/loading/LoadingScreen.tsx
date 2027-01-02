// A map's loading screen (docs/systems/site.md#the-loading-screen): one of the five paintings of the Ashen Marches
// (docs/game/compendium/website.md#the-loading-screens), the map's name, a tip, and a bar that follows the real
// load, step by step: the game's chunk, the map, the models, the first frames. It shows from the moment the play
// screen opens until the map has drawn, then fades. Only the compositor moves it (the painting drifts, embers rise,
// ash falls), so it keeps moving while the page is busy; it never takes a pointer or a key.
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/i18n';
import { useProbe } from '../../rendering/probe/probe-store';
import { type ArtId, artSources, hasArt, LOADING_ART } from '../site/art';
import { progressOf, stepOf, useLoad } from './load-store';
import './loading.css';

/** How long it fades once the map is on screen (ms); `--ww-medium`'s order. */
const FADE_MS = 320;
/** How long it waits for the map's name before it picks a common painting (ms); the map's own replaces it once. */
const NAME_WAIT_MS = 700;
const TIPS = 8;
/** A different first painting and tip each visit. */
const VISIT = Math.floor(Date.now() / 1000);

/** Each map's own painting: shown the first time the map opens in a visit, the others after. */
const MAP_ART: Readonly<Record<string, string>> = {
  broken_causeway: 'load_causeway',
  hollow_ravine: 'load_ravine',
  the_black_gate: 'load_black_gate',
};
/** A map without a painting of its own borrows the one nearest it (docs/systems/site.md#the-loading-screen). */
const BORROWED: Readonly<Record<string, string>> = {
  pale_drifts: 'load_causeway',
  cinder_wood: 'load_rest',
  sunken_court: 'load_shrine',
};
const artOf = (map: string | null) => (map ? (MAP_ART[map] ?? BORROWED[map]) : undefined);
const shown = new Set<string>();

/** Where each painting's subject stands (0–1 across): an upright phone shows the middle 40% around it. */
const FOCUS: Readonly<Record<string, number>> = {
  load_causeway: 0.5,
  load_ravine: 0.5,
  load_black_gate: 0.5,
  load_shrine: 0.5,
  load_rest: 0.5,
};

/** The map's id from its name's key (`map.<id>.name`). */
const mapOf = (title: string | null) => /^map\.(.+)\.name$/.exec(title ?? '')?.[1] ?? null;

/** The paintings of no map in particular (the shrine, the rest): any load may show them. */
const OWNED = new Set(Object.values(MAP_ART));
const COMMON: readonly ArtId[] = LOADING_ART.filter((id) => !OWNED.has(id));

/** The map's own painting, if this visit has not shown it yet (it is then marked shown). */
export function firstArt(title: string | null): ArtId | null {
  const map = mapOf(title);
  const own = artOf(map);
  if (!map || !own || !hasArt(own) || shown.has(map)) return null;
  shown.add(map);
  return own;
}

/**
 * The painting of a load: the map's own (or the one it borrows) the first time, else its own or a common one in turn.
 * Never another map's: a load not yet named shows a common one.
 */
export function loadingArt(load: number, title: string | null): ArtId | null {
  const first = firstArt(title);
  if (first) return first;
  const own = artOf(mapOf(title));
  const pool = own && hasArt(own) ? [...new Set<ArtId>([own, ...COMMON])] : COMMON;
  return pool.length ? (pool[(load + VISIT) % pool.length] ?? null) : null;
}

export function LoadingScreen() {
  const t = useT();
  const { load, done, ready, title } = useLoad();
  // Without a 3D context the play screen shows its own message: the screen steps aside.
  const failed = useProbe((s) => s.backend === 'none');
  const [art, setArt] = useState<ArtId | null>(null);
  const [gone, setGone] = useState(false);
  const leaving = ready || failed;

  const named = useRef(false);

  // The painting, once the map is named, or a common one after a moment without a name; a name that comes later
  // brings the map's own in its place, once (a first visit to the map). Never more than one change.
  useEffect(() => {
    if (title && !named.current) {
      named.current = true;
      const next = art ? firstArt(title) : loadingArt(load, title);
      if (next) setArt(next);
      return;
    }
    if (art || title) return;
    const timer = setTimeout(() => setArt(loadingArt(load, null)), NAME_WAIT_MS);
    return () => clearTimeout(timer);
  }, [art, load, title]);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setGone(true), FADE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);
  if (gone) return null;

  const sources = art ? artSources(art) : null;
  const step = stepOf(done) ?? 'prepare';
  const progress = progressOf(done);
  const tip = (load + VISIT) % TIPS;
  return (
    <div
      className="ww-loading"
      data-testid="loading"
      data-art={art ?? undefined}
      data-leaving={leaving || undefined}
      style={{ '--progress': progress } as CSSProperties}
    >
      {sources && art ? (
        <div
          key={art}
          className="ww-loading__art"
          style={
            {
              backgroundImage: `url(${sources.blur})`,
              '--focus-x': `${(FOCUS[art] ?? 0.5) * 100}%`,
            } as CSSProperties
          }
        >
          <img src={sources.src} srcSet={sources.webp} sizes="100vw" alt="" decoding="async" />
        </div>
      ) : null}
      <div className="ww-loading__rays" aria-hidden="true" />
      <div className="ww-loading__embers" aria-hidden="true">
        {EMBERS.map((x, i) => (
          <span key={x} style={{ '--x': `${x}%`, '--i': i } as CSSProperties} />
        ))}
      </div>
      <div className="ww-loading__shade" aria-hidden="true" />
      <p className="ww-loading__brand" aria-hidden="true">
        <img src="/icons/icon.svg" alt="" width={28} height={28} />
        {t('ui.title.name')}
      </p>
      <div className="ww-loading__words">
        <p className="ww-loading__region">{t('region.ashen_marches.name')}</p>
        {title ? <p className="ww-loading__place">{t(title)}</p> : null}
        <p className="ww-loading__tip">{t(`ui.loading.tip.${tip}`)}</p>
        <div
          className="ww-loading__bar"
          role="progressbar"
          aria-label={t('ui.loading.label')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-valuetext={t(`ui.loading.step.${step}`)}
        >
          <span />
        </div>
        <p className="ww-loading__step" aria-hidden="true">
          {t(`ui.loading.step.${step}`)}
        </p>
      </div>
    </div>
  );
}

/** Where the embers rise across the screen (%). */
const EMBERS = [6, 14, 23, 31, 42, 50, 58, 67, 76, 84, 93];
