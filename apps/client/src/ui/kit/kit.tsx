// The kit's pieces (docs/adr/0011-ui-carved-stone-and-resonance.md). Presentational only: no text
// of their own (callers pass translated strings), no state beyond what a control needs. Every piece
// is shown in the gallery (`/?gallery`).
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { amount, cx, percent } from './format';
import { Icon, type IconName } from './icons';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet';
  /** Fills its row: the one primary action of a screen. */
  wide?: boolean;
  icon?: IconName;
};

export function Button({ variant = 'secondary', wide, icon, className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx('ww-button', `ww-button--${variant}`, wide && 'ww-button--wide', className)}
      {...rest}
    >
      {icon ? <Icon name={icon} size={20} /> : null}
      {children}
    </button>
  );
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string };

/** A square, icon-only button; `label` is its accessible name. */
export function IconButton({ icon, label, className, ...rest }: IconButtonProps) {
  return (
    <button type="button" className={cx('ww-icon-button', className)} aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}

type SkillButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName;
  label: string;
  /** The cooldown left, 1 → 0: a ring empties round the icon. */
  cooldown?: number;
  /** `armed`: waits for a click on the place · `aiming`: a drag aims it · `blocked`: it cannot fire now. */
  look?: 'ready' | 'armed' | 'aiming' | 'blocked';
  /** The signature skill is larger. */
  size?: 'md' | 'lg';
};

/**
 * A round skill button for the thumb (docs/game/13-ui-ux.md): an icon, a cooldown ring, a state. Out of the tab
 * order by default: every skill has its key. The input wires its pointers (input/controls.tsx).
 */
export function SkillButton({
  icon,
  label,
  cooldown = 0,
  look = 'ready',
  size = 'md',
  className,
  ...rest
}: SkillButtonProps) {
  const left = Math.min(1, Math.max(0, cooldown));
  return (
    <button
      type="button"
      tabIndex={-1}
      className={cx('ww-skill', `ww-skill--${size}`, className)}
      aria-label={label}
      data-look={left > 0 ? 'cooling' : look}
      style={{ '--ww-skill-left': left } as CSSProperties}
      {...rest}
    >
      <Icon name={icon} size={size === 'lg' ? 30 : 26} />
    </button>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('ww-panel', className)}>{children}</div>;
}

interface ChipProps {
  icon: IconName;
  value: number;
  /** With a target the chip shows progress and lights up when met. */
  target?: number;
  tone?: 'warn';
  label: string;
}

/** An icon and a number: a currency, a count, a goal and its progress. */
export function Chip({ icon, value, target, tone, label }: ChipProps) {
  const met = target !== undefined && value >= target;
  return (
    <span
      className={cx('ww-chip', met && 'ww-chip--met', tone === 'warn' && 'ww-chip--warn')}
      role="img"
      aria-label={label}
    >
      <Icon name={icon} size={18} />
      <span>{amount(value)}</span>
      {target !== undefined ? <span className="ww-chip-target">{`/ ${target}`}</span> : null}
      {target !== undefined ? (
        <span
          className="ww-chip-bar"
          style={{ transform: `scaleX(${Math.min(1, value / Math.max(1, target))})` }}
        />
      ) : null}
    </span>
  );
}

interface MeterProps {
  label: string;
  value: number;
  max: number;
  tone?: 'health' | 'vitality' | 'energy' | 'danger';
}

export function Meter({ label, value, max, tone }: MeterProps) {
  return (
    <div className={cx('ww-meter', tone && `ww-meter--${tone}`)}>
      <div className="ww-meter-head">
        <span>{label}</span>
        <span>{`${value} / ${max}`}</span>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a native meter cannot carry the kit's track and fill */}
      <div
        className="ww-meter-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
      >
        <div className="ww-meter-fill" style={{ inlineSize: percent(value, max) }} />
      </div>
    </div>
  );
}

interface ToggleProps {
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
}

export function Toggle({ label, checked, onChange }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="ww-toggle"
      onClick={() => onChange(!checked)}
    >
      <span>{label}</span>
      <span className="ww-toggle-track">
        <span className="ww-toggle-thumb" />
      </span>
    </button>
  );
}

interface OptionProps {
  label: string;
  checked: boolean;
  onSelect(): void;
}

/** One choice of a single-choice list (wrap them in `role="radiogroup"`). */
export function Option({ label, checked, onSelect }: OptionProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a 48 px row with its own mark; a native radio cannot be styled into one
    <button type="button" role="radio" aria-checked={checked} className="ww-option" onClick={onSelect}>
      <span>{label}</span>
      <span className="ww-option-mark" />
    </button>
  );
}

/** Whom a boon strengthens: the colour of its card. */
export type BoonTarget = 'wayfarer' | 'colossus';

interface BoonCardProps {
  target: BoonTarget;
  /** Whom it strengthens, in words. */
  targetLabel: string;
  rarity: 'common' | 'uncommon' | 'rare';
  /** The rarity in words. */
  rarityLabel: string;
  icon: IconName;
  name: string;
  /** The one line of what it does. */
  blurb: string;
  /** The rank it would reach (I, II, III); absent for a new boon. */
  rank?: string;
  selected: boolean;
  onSelect(): void;
}

/** One boon of the offer: whom it strengthens (colour and words), its rarity, name and one line. */
export function BoonCard({
  target,
  targetLabel,
  rarity,
  rarityLabel,
  icon,
  name,
  blurb,
  rank,
  selected,
  onSelect,
}: BoonCardProps) {
  return (
    <button
      type="button"
      className={cx('ww-card', `ww-card--${target}`, `ww-card--${rarity}`)}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="ww-card-head">
        <Icon name={icon} />
        <span className="ww-card-target">{targetLabel}</span>
        <span className="ww-card-rarity">{rarityLabel}</span>
        {rank ? <span className="ww-card-rank">{rank}</span> : null}
      </span>
      <span className="ww-card-name">{name}</span>
      <span className="ww-card-hint">{blurb}</span>
    </button>
  );
}
