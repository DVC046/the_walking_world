// The input pad (development: `/?input`): a flat ground where a test marker walks by the frames the input
// makes, one per 60 Hz step, by the stick, the mouse or the keys; the skill buttons light the readout and a
// reticle shows the Mark's aim. Card M0.C2's proof (e2e `input`); the session (M0.C3) wires the same pieces to
// the world. The marker carries its position, the last device and the buttons seen as data attributes.
import { frameAim, frameMove } from '@ww/game-core';
import { useEffect, useMemo, useRef } from 'react';
import { useFlow } from '../app/flow';
import { useT } from '../i18n/i18n';
import { IconButton } from '../ui/kit/kit';
import { TouchControls } from './controls';
import { attachInput } from './dom';
import { InputState } from './state';
import { planeView } from './view';

/** Pixels per metre on the pad, the marker's speed in m/s, the step in ms. */
const SCALE = 40;
const SPEED = 5;
const STEP_MS = 1000 / 60;
const MAX_CATCH_UP = 5;

export default function InputPad() {
  const t = useT();
  const go = useFlow((s) => s.go);
  const surface = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const aim = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const input = useMemo(
    () => new InputState(matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'),
    [],
  );

  useEffect(() => {
    const el = surface.current;
    if (!el) return;
    const pos = { x: 0, z: 0 };
    const view = planeView(el, SCALE, () => pos);
    const detach = attachInput(el, input);
    let seen = 0;
    let steps = 0;
    let acc = 0;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      acc += Math.min(now - last, 250);
      last = now;
      let n = 0;
      while (acc >= STEP_MS && n < MAX_CATCH_UP) {
        const f = input.frame(view);
        const m = frameMove(f);
        const r = el.getBoundingClientRect();
        const hx = r.width / 2 / SCALE;
        const hz = r.height / 2 / SCALE;
        pos.x = Math.max(-hx, Math.min(hx, pos.x + (m.x * m.strength * SPEED) / 60));
        pos.z = Math.max(-hz, Math.min(hz, pos.z + (m.z * m.strength * SPEED) / 60));
        seen |= f.buttons;
        steps++;
        acc -= STEP_MS;
        n++;
      }
      if (n === MAX_CATCH_UP) acc = 0;
      const f = input.last;
      const mk = marker.current;
      if (mk) {
        mk.style.transform = `translate(${pos.x * SCALE}px, ${-pos.z * SCALE}px)`;
        mk.dataset.x = pos.x.toFixed(2);
        mk.dataset.z = pos.z.toFixed(2);
        mk.dataset.device = input.lastDevice;
        mk.dataset.buttons = String(seen);
        mk.dataset.steps = String(steps);
      }
      const a = aim.current;
      if (a) {
        const off = frameAim(f);
        a.hidden = f.ax === 0 && f.ay === 0;
        a.style.transform = `translate(${(pos.x + off.x) * SCALE}px, ${-(pos.z + off.z) * SCALE}px)`;
      }
      if (readout.current) {
        readout.current.textContent = `${t(`ui.input.device.${input.lastDevice}`)} · ${f.x} ${f.y} · ${f.ax} ${f.ay} · ${f.buttons}`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      detach();
    };
  }, [input, t]);

  return (
    <section className="ww-input-pad">
      <div ref={surface} className="ww-input-surface" data-testid="input-surface">
        <div ref={aim} className="ww-input-aim" hidden />
        <div ref={marker} className="ww-input-marker" data-testid="marker" />
        <TouchControls input={input} />
      </div>
      <header className="ww-input-bar">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={() => go('title')} />
        <span ref={readout} className="ww-input-readout" data-testid="readout" />
      </header>
    </section>
  );
}
