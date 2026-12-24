// The recall button (card M2.C1, docs/game/05-exploration.md#the-way-back): shown only outside the Wake, above the
// skill buttons on the thumb's side. Held (a thumb, the mouse, or R through the input), a ring fills round it over the
// second the simulation counts; after a pull its rest empties round it like a skill's; beyond the lost band it calls
// (ready at once). The HUD places it and paints it every animation frame (`paintRecall`), outside React.
import type { PointerEvent as ReactPointerEvent, Ref } from 'react';
import type { RecallPaint } from '../../game/wake/look';
import { useT } from '../../i18n/i18n';
import { Icon } from '../kit/icons';
import { paintSkill } from '../kit/kit';

/** The button's size (px): the skill buttons' own. */
export const RECALL_SIZE = 60;

export interface RecallHold {
  press(device: 'touch' | 'mouse'): void;
  release(): void;
}

export function RecallButton({ hold, ref }: { hold: RecallHold; ref: Ref<HTMLButtonElement> }) {
  const t = useT();
  const device = (e: ReactPointerEvent) => (e.pointerType === 'mouse' ? 'mouse' : 'touch');
  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      hidden
      className="ww-skill ww-hud-recall"
      aria-label={t('ui.hud.recall')}
      aria-keyshortcuts="R"
      data-testid="hud-recall"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        hold.press(device(e));
      }}
      onPointerUp={() => hold.release()}
      onPointerCancel={() => hold.release()}
      onLostPointerCapture={() => hold.release()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="ww-hud-recall-hold" aria-hidden="true" />
      <Icon name="wake" size={26} />
      <span className="ww-hud-recall-key" aria-hidden="true">
        R
      </span>
    </button>
  );
}

/**
 * Paints the recall on its button, writing only what changed: shown or hidden, the hold's ring (`--ww-recall-hold`),
 * the rest's ring and `data-cooling` (as a skill's), `data-lost`, `data-holding`.
 */
export function paintRecall(el: HTMLElement, paint: Readonly<RecallPaint>): void {
  if (el.hidden === paint.offered) el.hidden = !paint.offered;
  if (!paint.offered) return;
  paintSkill(el, { cooldown: paint.cooldown, blocked: false });
  const hold = String(Math.round(paint.hold * 60) / 60);
  if (el.dataset.hold !== hold) {
    el.dataset.hold = hold;
    el.style.setProperty('--ww-recall-hold', hold);
  }
  flag(el, 'holding', paint.hold > 0);
  flag(el, 'lost', paint.lost);
}

function flag(el: HTMLElement, name: 'holding' | 'lost', on: boolean): void {
  if ((el.dataset[name] !== undefined) !== on) {
    if (on) el.dataset[name] = '';
    else delete el.dataset[name];
  }
}
