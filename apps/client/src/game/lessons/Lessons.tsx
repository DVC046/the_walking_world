// The first journey's lessons over the play screen (card M5.C5, docs/systems/lessons.md#on-screen): the line the
// simulation shows now (`shownLesson`) in the kit's panel under the HUD's top, its arrow to the place on the ground, the
// control or the Resonator, and Skip all. Each lesson over is kept in the profile at once (a reload never teaches it
// again); Skip all records every lesson and hides them for the rest of the journey. The arrow follows the camera every
// animation frame by reference, outside React; the line changes through React only when another lesson shows.
import { shownLesson } from '@ww/game-core';
import type { Lesson } from '@ww/shared/schemas';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type * as THREE from 'three/webgpu';
import { useT } from '../../i18n/i18n';
import type { Device } from '../../input/state';
import { sawLessons } from '../../platform/host';
import { type EdgePlace, edgePlace, onScreen, toPixels } from '../../ui/hud/look';
import { type ScreenPoint, screenOf } from '../../ui/hud/screen';
import { LessonArrow, LessonLine } from '../../ui/kit/LessonLine';
import type { Session } from '../session';
import { ARROW_GAP, type ArrowAt, allLessons, arrowAim, besideBox, lessonText } from './teach';
import './lessons.css';

/** Px kept between an arrow at the screen's edge and the edge. */
const EDGE_HALF = 24;
/** Frames between two measures of the HUD's top, which the line stands under (a turned phone moves it). */
const MEASURE_EVERY = 30;

/** The line's top under the HUD's top row and progress (px in the overlay). */
function measureTop(el: HTMLElement): void {
  const top = document.querySelector('.ww-hud-top')?.getBoundingClientRect().bottom;
  if (top === undefined) return;
  const y = Math.max(0, Math.round(top - el.getBoundingClientRect().top));
  el.style.setProperty('--ww-lessons-top', `${y}px`);
}

/** The device the input boundary last heard (the InputState): the line names the stick or the keys by it. */
export interface DeviceSource {
  readonly lastDevice: Device;
  subscribe(listener: () => void): () => void;
}

export function Lessons({
  session,
  camera,
  input,
}: {
  session: Session;
  camera: () => THREE.Camera | null;
  input: DeviceSource;
}) {
  const t = useT();
  const device = useSyncExternalStore(input.subscribe, () => input.lastDevice);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [skipped, setSkipped] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (skipped) return;
    const world = session.world;
    const at: ScreenPoint = { x: 0, y: 0, ahead: true };
    const place: EdgePlace = { x: 0, y: 0, angle: 0, inside: false };
    const aimed: ArrowAt = { x: 0, y: 0, angle: 0 };
    let kept = 0;
    let shown: Lesson | null = null;
    let raf = 0;
    let frames = 0;

    /** Where the arrow of `now` stands this frame, or false when it has nowhere to point. */
    const aim = (now: Lesson, el: HTMLElement): boolean => {
      const to = arrowAim(now);
      if (!to) return false;
      const box = el.getBoundingClientRect();
      if (to.to === 'element') {
        const target = document.querySelector<HTMLElement>(`[data-testid="${to.testid}"]`);
        const r = target?.getBoundingClientRect();
        if (!target || target.hidden || !r || r.width === 0) return false;
        besideBox(
          {
            left: r.left - box.left,
            top: r.top - box.top,
            right: r.right - box.left,
            bottom: r.bottom - box.top,
          },
          to.side,
          aimed,
        );
        return true;
      }
      const cam = camera();
      if (!cam || !world.lessons.placed) return false;
      screenOf(cam, world.lessons.x, 0, world.lessons.z, at);
      const px = toPixels(at.x, at.y, box.width, box.height);
      if (onScreen(at.x, at.y, at.ahead)) {
        aimed.x = px.x;
        aimed.y = Math.max(EDGE_HALF, px.y - ARROW_GAP);
        aimed.angle = Math.PI / 2;
        return true;
      }
      edgePlace(px.x, px.y, { left: 0, top: 0, right: box.width, bottom: box.height }, EDGE_HALF, place);
      aimed.x = place.x;
      aimed.y = place.y;
      aimed.angle = place.angle;
      return true;
    };

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const state = world.lessons;
      // Each lesson over joins the profile at once: a reload never teaches it again.
      if (state.seen.length > kept) {
        void sawLessons(state.seen.slice(kept));
        kept = state.seen.length;
      }
      const now = world.ended || world.resonator.offer ? null : shownLesson(state);
      const el = root.current;
      const a = arrow.current;
      if (!el || !a) return;
      if (now !== shown || (now && ++frames % MEASURE_EVERY === 0)) measureTop(el);
      if (now !== shown) {
        shown = now;
        setLesson(now);
      }
      const on = now !== null && aim(now, el);
      if (on) {
        a.style.translate = `${aimed.x}px ${aimed.y}px`;
        a.style.setProperty('--ww-lesson-angle', `${aimed.angle}rad`);
      }
      if (a.hidden === on) a.hidden = !on;
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [session, camera, skipped]);

  if (skipped) return null;
  return (
    <div ref={root} className="ww-lessons" data-testid="lessons">
      {lesson ? (
        <div className="ww-lessons-line" data-lesson={lesson.id} data-device={device}>
          <LessonLine
            text={t(lessonText(lesson, device))}
            skipLabel={t('ui.lessons.skip')}
            testid="lesson"
            onSkip={() => {
              setSkipped(true);
              setLesson(null);
              void sawLessons(allLessons());
            }}
          />
        </div>
      ) : null}
      <LessonArrow ref={arrow} testid="lesson-arrow" hidden />
    </div>
  );
}
