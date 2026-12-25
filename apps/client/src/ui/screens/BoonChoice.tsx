// The boon choice (card M4.C1, docs/game/13-ui-ux.md#the-boon-choice, docs/systems/hud.md#the-boon-choice): while an
// offer stands the session waits (session.ts `choosing`) and three `BoonCard`s rise over the dimmed field. A card is
// selected, then confirmed: a second tap or click on it, Choose, or keys 1–3 then Enter (the arrows move the selection);
// nothing is taken by accident. The choice reaches the simulation as a frame (`Session.choose`); the chosen card then
// flies to its target's side of the HUD (the Wayfarer's at the left, the colossus's at the right) as the others fade.
// The HUD mounts it (Hud.tsx) and keeps its keys off while the pause is over it.
import type { Boon } from '@ww/shared/schemas';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/i18n';
import { isIconName } from '../kit/icons';
import { BoonCard, type BoonTarget, Button } from '../kit/kit';
import './boon.css';

/** One card of the offer as the projection gives it: a boon and the rank taking it gives. */
export interface OfferShown {
  boon: string;
  rank: number;
}

/** How long the chosen card flies (ms); boon.css times its animation by the same. */
export const FLY_MS = 520;

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

/** The rank a card gives, as the card shows it (I for a new boon). */
export function rankLabel(rank: number): string {
  return ROMAN[rank - 1] ?? String(rank);
}

/** The card a key selects (Digit or Numpad 1–3), else −1. */
export function keyCard(code: string, cards: number): number {
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  const i = m ? Number(m[1]) - 1 : -1;
  return i < cards ? i : -1;
}

export interface BoonChoiceProps {
  /** The offer standing (the projection's `resonator.offer`); null: none. */
  offer: readonly OfferShown[] | null;
  /** The offers made this map: a new offer starts with nothing selected. */
  made: number;
  /** The boons by id (the world's content). */
  boons: Readonly<Record<string, Boon>>;
  /** The keys answer (false while the pause is over the choice). */
  active: boolean;
  /** Card `index` confirmed: the session takes it. */
  onChoose(index: number): void;
}

interface Leaving {
  cards: readonly OfferShown[];
  index: number;
  fly: { x: number; y: number };
}

export function BoonChoice({ offer, made, boons, active, onChoose }: BoonChoiceProps) {
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  // A new offer (two bars at once give two in a row) shows at once over the card still flying.
  useEffect(() => {
    if (!leaving) return;
    const done = window.setTimeout(() => setLeaving(null), FLY_MS);
    return () => window.clearTimeout(done);
  }, [leaving]);
  const open = offer && offer.length > 0 ? offer : null;
  if (!open && !leaving) return null;
  // One card set by its offer's number: the one chosen stays mounted while it flies.
  return (
    <Offer
      key={made}
      cards={open ?? leaving?.cards ?? []}
      boons={boons}
      active={active}
      {...(!open && leaving ? { leaving } : {})}
      onChoose={(index, fly) => {
        if (!open) return;
        setLeaving({ cards: open, index, fly });
        onChoose(index);
      }}
    />
  );
}

interface OfferProps {
  cards: readonly OfferShown[];
  boons: Readonly<Record<string, Boon>>;
  active?: boolean;
  leaving?: Leaving;
  onChoose?(index: number, fly: { x: number; y: number }): void;
}

/** Where the chosen card flies: from its middle to the middle of its target's side of the HUD. */
function flight(layer: HTMLElement | null, index: number, target: BoonTarget): { x: number; y: number } {
  const card = layer?.querySelectorAll<HTMLElement>('.ww-card')[index];
  const side = layer?.closest('.ww-hud')?.querySelector<HTMLElement>(`.ww-hud-side--${target}`);
  if (!card || !side) return { x: 0, y: 0 };
  const a = card.getBoundingClientRect();
  const b = side.getBoundingClientRect();
  return {
    x: Math.round(b.left + b.width / 2 - (a.left + a.width / 2)),
    y: Math.round(b.top + b.height / 2 - (a.top + a.height / 2)),
  };
}

function Offer({ cards, boons, active = false, leaving, onChoose }: OfferProps) {
  const t = useT();
  const [selected, setSelected] = useState(-1);
  const layer = useRef<HTMLDivElement>(null);
  const chosen = useRef(false);

  const confirm = (index: number) => {
    const card = cards[index];
    const boon = card ? boons[card.boon] : undefined;
    if (!boon || chosen.current || !onChoose) return;
    chosen.current = true;
    onChoose(index, flight(layer.current, index, boon.target));
  };
  const pick = (index: number) => {
    if (leaving) return;
    if (index === selected) confirm(index);
    else setSelected(index);
  };
  const state = useRef({ selected, confirm, pick });
  state.current = { selected, confirm, pick };

  // Keys 1–3 select, Enter (or Space) confirms, the arrows move the selection: caught before the input and the HUD.
  useEffect(() => {
    if (!active || leaving) return;
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const s = state.current;
      const n = cards.length;
      const i = keyCard(e.code, n);
      let used = true;
      if (i >= 0) {
        if (!e.repeat) setSelected(i);
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
        if (!e.repeat && s.selected >= 0) s.confirm(s.selected);
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
        setSelected((s.selected <= 0 ? n : s.selected) - 1);
      } else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
        setSelected((s.selected + 1) % n);
      } else used = false;
      if (!used) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [active, leaving, cards.length]);

  // The layer takes the focus as it opens: nothing behind it keeps a key.
  useEffect(() => {
    if (!leaving) layer.current?.focus({ preventScroll: true });
  }, [leaving]);

  const shownSelected = leaving ? leaving.index : selected;
  const style = leaving
    ? ({ '--ww-fly-x': `${leaving.fly.x}px`, '--ww-fly-y': `${leaving.fly.y}px` } as CSSProperties)
    : undefined;
  return (
    <div
      ref={layer}
      className="ww-boon-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ww-boon-title"
      tabIndex={-1}
      data-testid="boon-choice"
      data-leaving={leaving ? '' : undefined}
      style={style}
    >
      <div className="ww-boon-panel">
        <h2 id="ww-boon-title" className="ww-boon-title">
          {t('ui.boon.title')}
        </h2>
        <p className="ww-boon-hint">{t('ui.boon.hint')}</p>
        <div className="ww-boon-cards" data-count={cards.length}>
          {cards.map((card, i) => {
            const boon = boons[card.boon];
            if (!boon) return null;
            return (
              <div
                key={card.boon}
                className="ww-boon-slot"
                style={{ '--ww-boon-i': i } as CSSProperties}
                data-chosen={leaving?.index === i ? '' : undefined}
                data-testid={`boon-card-${i}`}
                data-boon={card.boon}
              >
                <BoonCard
                  target={boon.target}
                  targetLabel={t(`ui.boon.target.${boon.target}`)}
                  rarity={boon.rarity}
                  rarityLabel={t(`ui.rarity.${boon.rarity}`)}
                  icon={isIconName(boon.icon) ? boon.icon : 'info'}
                  name={t(boon.name)}
                  blurb={t(boon.blurb)}
                  rank={rankLabel(card.rank)}
                  selected={shownSelected === i}
                  onSelect={() => pick(i)}
                />
                <span className="ww-boon-key" aria-hidden="true">
                  {i + 1}
                </span>
              </div>
            );
          })}
        </div>
        <Button
          variant="primary"
          icon="play"
          wide
          disabled={shownSelected < 0 || Boolean(leaving)}
          data-testid="boon-choose"
          onClick={() => {
            if (selected >= 0) confirm(selected);
          }}
        >
          {t('ui.boon.choose')}
        </Button>
      </div>
    </div>
  );
}
