// The Interact button and the discovery's card (card M2.C3, docs/game/05-exploration.md#sites, docs/systems/hud.md). The
// button shows only while a site is in reach (or a relic lies near), beside the recall above the skill buttons; held (a
// thumb, the mouse, or F through the input) it presses the input's `interact` control, and a gold ring fills round it
// over the site's channel as the simulation counts it. The HUD places it and paints it every animation frame
// (`paintInteract`), outside React. On a find the card rises over the field for a few seconds: the site's name, what it
// gave, its short line.
import type { PointerEvent as ReactPointerEvent, Ref } from 'react';
import type { Projection } from '../../game/projection';
import { DISCOVERY_STEPS, type InteractPaint, type RewardLine } from '../../game/sites/look';
import { useT } from '../../i18n/i18n';
import { Icon, type IconName } from '../kit/icons';

/** The button's size (px): the skill buttons' own. */
export const INTERACT_SIZE = 60;

export interface InteractHold {
  press(device: 'touch' | 'mouse'): void;
  release(): void;
}

export function InteractButton({ hold, ref }: { hold: InteractHold; ref: Ref<HTMLButtonElement> }) {
  const t = useT();
  const device = (e: ReactPointerEvent) => (e.pointerType === 'mouse' ? 'mouse' : 'touch');
  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      hidden
      className="ww-skill ww-hud-interact"
      aria-label={t('ui.hud.interact')}
      aria-keyshortcuts="F"
      data-testid="hud-interact"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        hold.press(device(e));
      }}
      onPointerUp={() => hold.release()}
      onPointerCancel={() => hold.release()}
      onLostPointerCapture={() => hold.release()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="ww-hud-interact-hold" aria-hidden="true" />
      <Icon name="discovery" size={26} />
      <span className="ww-hud-recall-key" aria-hidden="true">
        F
      </span>
    </button>
  );
}

/** Paints the button, writing only what changed: shown or hidden, `data-offered`, the channel's ring (`--ww-interact-hold`). */
export function paintInteract(el: HTMLElement, paint: Readonly<InteractPaint>): void {
  const on = paint.offered !== null;
  if (el.hidden === on) el.hidden = !on;
  if (!on) {
    if (el.dataset.offered) delete el.dataset.offered;
    return;
  }
  if (el.dataset.offered !== paint.offered) el.dataset.offered = paint.offered ?? '';
  const hold = String(Math.round(paint.hold * 120) / 120);
  if (el.dataset.hold !== hold) {
    el.dataset.hold = hold;
    el.style.setProperty('--ww-interact-hold', hold);
  }
}

/** The discovery's card while it shows (`DISCOVERY_STEPS` from the find), else null. */
export function discoveryShown(p: Pick<Projection, 'discovery' | 'step'>): Projection['discovery'] {
  return p.discovery && p.step - p.discovery.at < DISCOVERY_STEPS ? p.discovery : null;
}

const REWARD_ICONS: Record<string, IconName> = {
  'ui.discovery.resource': 'gather',
  'ui.discovery.memory': 'memory',
  'ui.discovery.boon': 'elite',
  'ui.discovery.heal': 'health',
};

export function DiscoveryCard({ found }: { found: NonNullable<Projection['discovery']> }) {
  const t = useT();
  const line = (r: RewardLine) => {
    const names = Object.fromEntries(Object.entries(r.names ?? {}).map(([k, key]) => [k, t(key)]));
    return t(r.key, { ...r.values, ...names });
  };
  return (
    <section key={found.at} className="ww-hud-discovery" role="status" data-testid="hud-discovery">
      <p className="ww-hud-discovery-kicker">{t('ui.discovery.found')}</p>
      <h2 className="ww-hud-discovery-name">{t(found.name)}</h2>
      {found.rewards.length ? (
        <ul className="ww-hud-discovery-rewards" data-testid="hud-discovery-rewards">
          {found.rewards.map((r, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the rewards in the discovery's order, never reordered
            <li key={i}>
              <Icon name={REWARD_ICONS[r.key] ?? 'discovery'} size={16} />
              <span>{line(r)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="ww-hud-discovery-line">{t(found.hint)}</p>
    </section>
  );
}
