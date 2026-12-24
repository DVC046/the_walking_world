// A round skill button for the thumb (docs/game/13-ui-ux.md#the-hud, card M1.C2): an icon, a cooldown ring that
// empties round it, a state, and on the Mark the core energy it costs. In play the ring and the state change every
// frame, so the game paints them on the element (`paintSkill`), outside React; the props give the gallery's still look.
import type { ButtonHTMLAttributes, CSSProperties, Ref } from 'react';
import { cx } from './format';
import { Icon, type IconName } from './icons';

type SkillButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName;
  label: string;
  /** The cooldown left, 1 → 0: a ring empties round the icon. */
  cooldown?: number;
  /** `armed`: waits for a click on the place · `aiming`: a drag aims it · `blocked`: it cannot fire now. */
  look?: 'ready' | 'armed' | 'aiming' | 'blocked';
  /** The signature skill is larger. */
  size?: 'md' | 'lg';
  /** What one use costs the colossus in core energy, shown on the button (the Mark). */
  cost?: number;
  /** The text for the cost (the caller translates it). */
  costLabel?: string;
  ref?: Ref<HTMLButtonElement>;
};

/**
 * Out of the tab order by default: every skill has its key. The input wires its pointers (input/controls.tsx).
 */
export function SkillButton({
  icon,
  label,
  cooldown = 0,
  look = 'ready',
  size = 'md',
  cost,
  costLabel,
  className,
  ref,
  ...rest
}: SkillButtonProps) {
  const left = Math.min(1, Math.max(0, cooldown));
  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      className={cx('ww-skill', `ww-skill--${size}`, className)}
      aria-label={costLabel ? `${label} · ${costLabel}` : label}
      data-look={left > 0 ? 'cooling' : look}
      style={{ '--ww-skill-left': left } as CSSProperties}
      {...rest}
    >
      <Icon name={icon} size={size === 'lg' ? 30 : 26} />
      {cost !== undefined ? (
        <span className="ww-skill-cost" aria-hidden="true">
          {cost}
        </span>
      ) : null}
    </button>
  );
}

/** What the game paints on a skill button each frame. */
export interface SkillPaint {
  /** The rest left, 1 just used → 0 ready. */
  cooldown: number;
  /** It would not work now (the Mark: out of the colossus's reach, too little energy, the colossus busy). */
  blocked: boolean;
}

/**
 * Paints the ring and the state on a skill button, writing only what changed (no React render). `data-cooling` and
 * `data-blocked` sit beside the look the props give, so a render never undoes them.
 */
export function paintSkill(el: HTMLElement, paint: Readonly<SkillPaint>): void {
  const left = Math.round(Math.min(1, Math.max(0, paint.cooldown)) * 200) / 200;
  const was = el.dataset.left;
  const now = String(left);
  if (was !== now) {
    el.dataset.left = now;
    el.style.setProperty('--ww-skill-left', now);
  }
  toggle(el, 'cooling', left > 0);
  toggle(el, 'blocked', paint.blocked);
}

function toggle(el: HTMLElement, name: 'cooling' | 'blocked', on: boolean): void {
  if ((el.dataset[name] !== undefined) !== on) {
    if (on) el.dataset[name] = '';
    else delete el.dataset[name];
  }
}
