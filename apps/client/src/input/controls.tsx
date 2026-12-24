// The on-screen controls over the game: the floating stick under the left thumb (drawn only while held) and
// the three skill buttons under the right, mirrored when the stick is set right (docs/game/14-controls.md).
// Each control carries `data-input-control`, so the surface leaves its pointers to it. Mouse clicks work on
// them too: the Mark's button arms a click on the place. In play the game paints each button's cooldown ring and
// state every frame (`skills`, card M1.C2) and the Mark shows its core energy cost.
import { SKILLS } from '@ww/game-data';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/i18n';
import { paintSkill, SkillButton, type SkillPaint } from '../ui/kit/kit';
import type { Device, InputLook, InputState } from './state';
import type { StickSide } from './stick';
import { TUNING } from './tuning';
import './input.css';

const deviceOf = (e: ReactPointerEvent): Device => (e.pointerType === 'mouse' ? 'mouse' : 'touch');

/** The skills' names by slot, from the content (`skills/*.json`). */
const NAME: Readonly<Record<string, string>> = Object.fromEntries(SKILLS.map((s) => [s.slot, s.name]));

type Slot = 'dash' | 'burst' | 'mark';
type SkillsLook = { readonly [K in Slot]: SkillPaint };

interface ControlsProps {
  input: InputState;
  side?: StickSide;
  /** Each button's ring and state now, read every animation frame (the session's skills). */
  skills?: () => SkillsLook;
  /** The core energy a mark costs the colossus, shown on its button. */
  markCost?: number;
}

export function TouchControls({ input, side = 'left', skills, markCost }: ControlsProps) {
  const t = useT();
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const buttons = useRef<Partial<Record<Slot, HTMLButtonElement | null>>>({});
  const [mark, setMark] = useState<InputLook['mark']>('idle');

  // The stick follows the thumb per animation frame, outside React.
  useEffect(() => {
    let raf = 0;
    let shown: InputLook['mark'] = 'idle';
    const draw = () => {
      const look = input.look();
      const b = base.current;
      const k = knob.current;
      if (b && k) {
        const s = look.stick;
        b.hidden = !s;
        k.hidden = !s;
        if (s) {
          b.style.transform = `translate(${s.ox}px, ${s.oy}px)`;
          k.style.transform = `translate(${s.x}px, ${s.y}px)`;
        }
      }
      if (skills) {
        const paint = skills();
        for (const slot of ['dash', 'burst', 'mark'] as const) {
          const el = buttons.current[slot];
          if (el) paintSkill(el, paint[slot]);
        }
      }
      if (look.mark !== shown) {
        shown = look.mark;
        setMark(look.mark);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [input, skills]);

  const hold = (name: 'dash' | 'burst') => ({
    'data-input-control': name,
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      input.pressControl(name, deviceOf(e));
    },
    onPointerUp: () => input.releaseControl(name),
    onPointerCancel: () => input.releaseControl(name),
    onLostPointerCapture: () => input.releaseControl(name),
  });

  return (
    <>
      <div className="ww-stick" aria-hidden="true">
        <div
          ref={base}
          className="ww-stick-base"
          hidden
          style={{ '--ww-stick-r': `${TUNING.stickRadius}px` } as CSSProperties}
        />
        <div ref={knob} className="ww-stick-knob" hidden />
      </div>
      <div className="ww-controls" data-side={side === 'left' ? 'right' : 'left'}>
        <SkillButton
          icon="dash"
          label={t(NAME.dash ?? 'skill.dash.name')}
          ref={(el) => {
            buttons.current.dash = el;
          }}
          data-testid="skill-dash"
          {...hold('dash')}
        />
        <SkillButton
          icon="burst"
          label={t(NAME.burst ?? 'skill.arc_burst.name')}
          ref={(el) => {
            buttons.current.burst = el;
          }}
          data-testid="skill-burst"
          {...hold('burst')}
        />
        <SkillButton
          icon="mark"
          size="lg"
          label={t(NAME.mark ?? 'skill.guardians_mark.name')}
          look={mark === 'idle' ? 'ready' : mark}
          ref={(el) => {
            buttons.current.mark = el;
          }}
          {...(markCost === undefined
            ? {}
            : { cost: markCost, costLabel: t('ui.play.mark_cost', { cost: markCost }) })}
          data-testid="skill-mark"
          data-input-control="mark"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            input.markDown(e.pointerId, e.clientX, e.clientY, deviceOf(e));
          }}
          onPointerMove={(e) => input.markMove(e.pointerId, e.clientX, e.clientY)}
          onPointerUp={(e) => input.markUp(e.pointerId, e.clientX, e.clientY)}
          onPointerCancel={(e) => input.markCancel(e.pointerId)}
        />
      </div>
    </>
  );
}
