// The website's sections between the hero and the last call (docs/systems/site.md#the-page). Names and lines of
// skills, supports, Hollow and maps are the content's own text keys: the site says what the game says.
import type { CSSProperties, ReactNode } from 'react';
import { useT } from '../../i18n/i18n';
import { Icon, type IconName } from '../kit/icons';
import { type ArtId, hasArt } from './art';
import { LivingArt } from './LivingArt';
import { LOOKS } from './looks';

/** A section's head: eyebrow, title, lead. */
function Head({ id, eyebrow, title, lead }: { id: string; eyebrow: string; title: string; lead?: string }) {
  return (
    <header className="site-head reveal">
      <p className="site-eyebrow">{eyebrow}</p>
      <h2 id={`${id}-title`} className="site-title">
        {title}
      </h2>
      {lead ? <p className="site-lead">{lead}</p> : null}
    </header>
  );
}

function Section({ id, className = '', children }: { id: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={`site-section ${className}`} aria-labelledby={`${id}-title`}>
      {children}
    </section>
  );
}

const STEPS = [
  { key: 'walk', art: 'web_loop_walk', look: LOOKS.walk },
  { key: 'fight', art: 'web_loop_fight', look: LOOKS.fight },
  { key: 'explore', art: 'web_loop_explore', look: LOOKS.explore },
  { key: 'grow', art: 'web_loop_grow', look: LOOKS.grow },
] as const;

export function Loop() {
  const t = useT();
  return (
    <Section id="site-loop" className="site-loop">
      <Head
        id="site-loop"
        eyebrow={t('site.loop.eyebrow')}
        title={t('site.loop.title')}
        lead={t('site.loop.lead')}
      />
      <ol className="site-steps">
        {STEPS.map((s, i) => (
          <li key={s.key} className="site-step reveal" data-side={i % 2 ? 'right' : 'left'}>
            <div className="site-step__art" data-drift="0.06">
              {hasArt(s.art) ? (
                <LivingArt id={s.art} look={s.look} sizes="(min-width: 900px) 55vw, 100vw" />
              ) : null}
            </div>
            <div className="site-step__words">
              <p className="site-step__number" aria-hidden="true">
                {i + 1}
              </p>
              <p className="site-eyebrow">{t('site.loop.step', { n: i + 1 })}</p>
              <h3>{t(`site.loop.${s.key}.title`)}</h3>
              <p>{t(`site.loop.${s.key}.text`)}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/** Each card: the content's key (a Wayfarer's skill or the colossus's support), its icon, its painting, whose. */
const POWERS: readonly { key: string; icon: IconName; art: string; who: 'wayfarer' | 'colossus' }[] = [
  { key: 'skill.dash', icon: 'dash', art: 'web_power_dash', who: 'wayfarer' },
  { key: 'skill.arc_burst', icon: 'burst', art: 'web_power_arc_burst', who: 'wayfarer' },
  { key: 'skill.guardians_mark', icon: 'mark', art: 'web_power_mark', who: 'wayfarer' },
  { key: 'support.groundbreaker', icon: 'slam', art: 'web_power_groundbreaker', who: 'colossus' },
  { key: 'support.defensive_sweep', icon: 'colossus', art: 'web_power_sweep', who: 'colossus' },
  { key: 'support.resonance_pulse', icon: 'pulse', art: 'web_power_pulse', who: 'colossus' },
];

const whoColour = (who: 'wayfarer' | 'colossus') =>
  ({ '--family': `var(--ww-target-${who})` }) as CSSProperties;

export function Powers() {
  const t = useT();
  return (
    <Section id="site-powers" className="site-powers">
      <Head
        id="site-powers"
        eyebrow={t('site.powers.eyebrow')}
        title={t('site.powers.title')}
        lead={t('site.powers.lead')}
      />
      <ul className="site-cards">
        {POWERS.map((p, i) => (
          <li
            key={p.key}
            className="site-card reveal"
            style={{ ...whoColour(p.who), '--i': i } as CSSProperties}
            data-tilt=""
            data-testid="site-power"
          >
            <div className="site-card__art">
              {hasArt(p.art) ? (
                <LivingArt
                  id={p.art as ArtId}
                  look={LOOKS.card}
                  focus={[0.5, 0.35]}
                  sizes="(min-width: 900px) 30vw, 80vw"
                />
              ) : null}
            </div>
            <div className="site-card__words">
              <p className="site-card__who">
                <Icon name={p.who === 'wayfarer' ? 'blade' : 'colossus'} size={18} />
                {t(`site.powers.${p.who}`)}
              </p>
              <h3>{t(`${p.key}.name`)}</h3>
              <p>{t(`${p.key}.hint`)}</p>
            </div>
            <span className="site-card__badge" aria-hidden="true">
              <Icon name={p.icon} size={30} />
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const FOES = [
  ['hollowling', 'swarm'],
  ['ravager', 'pursuer'],
  ['screamer', 'ranged'],
  ['hollow_stalker', 'elite'],
  ['ashen_maw', 'boss'],
] as const;

export function Foes() {
  const t = useT();
  return (
    <Section id="site-hollow" className="site-hollow">
      <div className="site-band">
        {hasArt('web_hollow') ? (
          <LivingArt id="web_hollow" look={LOOKS.hollow} sizes="100vw" className="site-band__art" />
        ) : null}
        <div className="site-band__shade" aria-hidden="true" />
        <Head
          id="site-hollow"
          eyebrow={t('site.hollow.eyebrow')}
          title={t('site.hollow.title')}
          lead={t('site.hollow.lead')}
        />
      </div>
      <ul className="site-foes">
        {FOES.map(([id, role], i) => (
          <li
            key={id}
            className="site-foe reveal"
            data-role={role}
            style={{ '--i': i } as CSSProperties}
            data-testid="site-foe"
          >
            <p className="site-foe__role">{t(`site.hollow.role.${role}`)}</p>
            <h3>{t(`enemy.${id}.name`)}</h3>
            <p>{t(`enemy.${id}.hint`)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Each map: its id, its painting, its encounter and the encounter's icon. */
const MAPS = [
  ['broken_causeway', 'web_map_causeway', 'pursuit', 'hollow'],
  ['hollow_ravine', 'web_map_ravine', 'siege', 'armour'],
  ['the_black_gate', 'web_map_black_gate', 'boss', 'boss'],
] as const;

export function Maps() {
  const t = useT();
  return (
    <Section id="site-maps" className="site-maps">
      <Head
        id="site-maps"
        eyebrow={t('site.maps.eyebrow')}
        title={t('site.maps.title')}
        lead={t('site.maps.lead')}
      />
      <ul className="site-maps__list">
        {MAPS.map(([id, art, kind, icon], i) => (
          <li key={id} className="site-map reveal" data-map={id} style={{ '--i': i } as CSSProperties}>
            <div className="site-map__art">
              {hasArt(art) ? (
                <LivingArt
                  id={art}
                  look={i === 2 ? LOOKS.gate : i === 1 ? LOOKS.ravine : LOOKS.causeway}
                  sizes="(min-width: 900px) 33vw, 100vw"
                />
              ) : null}
            </div>
            <p className="site-map__when">{t(`site.maps.${kind}`, { n: i + 1 })}</p>
            <h3>
              <Icon name={icon} size={20} />
              {t(`map.${id}.name`)}
            </h3>
            <p>{t(`map.${id}.hint`)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** A painting beside its words, the words over its calm left: the memory and the Archive. */
function Split({
  id,
  art,
  look,
  children,
  className,
}: {
  id: string;
  art: ArtId | string;
  look: (typeof LOOKS)[keyof typeof LOOKS];
  children: ReactNode;
  className: string;
}) {
  return (
    <Section id={id} className={`site-split ${className}`}>
      <div className="site-split__art" data-drift="0.05">
        {hasArt(art) ? <LivingArt id={art} look={look} focus={[0.62, 0.5]} sizes="100vw" /> : null}
      </div>
      <div className="site-split__shade" aria-hidden="true" />
      <div className="site-split__words">{children}</div>
    </Section>
  );
}

export function Memory() {
  const t = useT();
  return (
    <Split id="site-memory" art="web_memory" look={LOOKS.memory} className="site-memory">
      <Head
        id="site-memory"
        eyebrow={t('site.memory.eyebrow')}
        title={t('site.memory.title')}
        lead={t('site.memory.lead')}
      />
      <blockquote className="site-memory__quote reveal">
        <p>{t('site.memory.quote')}</p>
        <footer>
          <Icon name="memory" size={18} />
          {t('site.memory.source')}
        </footer>
      </blockquote>
    </Split>
  );
}

const KEPT: readonly [string, IconName][] = [
  ['materials', 'ashstone'],
  ['memories', 'memory'],
  ['archive', 'archive'],
];

export function Archive() {
  const t = useT();
  return (
    <Split id="site-archive" art="web_archive" look={LOOKS.archive} className="site-archive">
      <Head
        id="site-archive"
        eyebrow={t('site.archive.eyebrow')}
        title={t('site.archive.title')}
        lead={t('site.archive.lead')}
      />
      <ul className="site-kept">
        {KEPT.map(([key, icon]) => (
          <li key={key} className="reveal">
            <span className="site-kept__icon">
              <Icon name={icon} size={24} />
            </span>
            <div>
              <h3>{t(`site.archive.${key}.title`)}</h3>
              <p>{t(`site.archive.${key}.text`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </Split>
  );
}

const PILLARS: readonly [string, IconName][] = [
  ['character', 'colossus'],
  ['hero', 'blade'],
  ['explore', 'discovery'],
  ['fair', 'warning'],
];

export function Pillars() {
  const t = useT();
  return (
    <Section id="site-pillars" className="site-pillars">
      <Head id="site-pillars" eyebrow={t('site.pillars.eyebrow')} title={t('site.pillars.title')} />
      <ul className="site-pillars__list">
        {PILLARS.map(([key, icon], i) => (
          <li key={key} className="site-pillar reveal" style={{ '--i': i } as CSSProperties} data-tilt="">
            <span className="site-pillar__icon">
              <Icon name={icon} size={28} />
            </span>
            <h3>{t(`site.pillars.${key}.title`)}</h3>
            <p>{t(`site.pillars.${key}.text`)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const ROAD = ['now', 'next', 'later'] as const;

export function Road() {
  const t = useT();
  return (
    <Section id="site-road" className="site-road">
      <Head id="site-road" eyebrow={t('site.road.eyebrow')} title={t('site.road.title')} />
      <ol className="site-road__list">
        {ROAD.map((key, i) => (
          <li
            key={key}
            className="site-road__stop reveal"
            data-when={key}
            style={{ '--i': i } as CSSProperties}
          >
            <span className="site-road__light" aria-hidden="true" />
            <p className="site-road__when">{t(`site.road.${key}`)}</p>
            <p>{t(`site.road.${key}.text`)}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

const QUESTIONS = ['what', 'devices', 'account', 'offline', 'length', 'lost'] as const;

export function Faq() {
  const t = useT();
  return (
    <Section id="site-faq" className="site-faq">
      <Head id="site-faq" eyebrow={t('site.faq.eyebrow')} title={t('site.faq.title')} />
      <div className="site-faq__list">
        {QUESTIONS.map((key) => (
          <details key={key} className="site-faq__item reveal">
            <summary>{t(`site.faq.${key}.q`)}</summary>
            <p>{t(`site.faq.${key}.a`)}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
