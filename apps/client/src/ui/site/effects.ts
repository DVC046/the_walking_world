// The website's motion (docs/systems/site.md#motion): sections rise into view (`.reveal` gains `is-in`; the hiding
// applies only under `site--moving`, so a page without script, or with reduced motion, shows everything), the bar
// darkens past the hero, a glowing line measures the scroll, `[data-drift]` paintings slide slower than the page,
// and `[data-tilt]` cards lean toward a fine pointer and carry its light. One scroll listener, one frame per change.
import { type RefObject, useEffect } from 'react';
import { reducedMotion } from '../../settings/settings';

export function useSiteEffects(scroller: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const still = reducedMotion();
    const cleanups: (() => void)[] = [];

    // Rising into view.
    const reveals = [...root.querySelectorAll<HTMLElement>('.reveal')];
    if (!still && typeof IntersectionObserver === 'function') {
      root.classList.add('site--moving');
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries)
            if (e.isIntersecting) {
              e.target.classList.add('is-in');
              io.unobserve(e.target);
            }
        },
        { root, rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
      );
      for (const r of reveals) io.observe(r);
      cleanups.push(() => io.disconnect());
    } else for (const r of reveals) r.classList.add('is-in');

    // The bar, the progress line and the drifting paintings follow the scroll.
    const drifting = still ? [] : [...root.querySelectorAll<HTMLElement>('[data-drift]')];
    let frame = 0;
    const follow = () => {
      frame = 0;
      const top = root.scrollTop;
      const span = Math.max(1, root.scrollHeight - root.clientHeight);
      root.style.setProperty('--scrolled', (top / span).toFixed(4));
      root.classList.toggle('site--past-hero', top > root.clientHeight * 0.6);
      const middle = root.clientHeight / 2;
      for (const el of drifting) {
        const box = el.getBoundingClientRect();
        const away = box.top + box.height / 2 - middle;
        el.style.setProperty('--drift', `${(-away * Number(el.dataset.drift ?? 0)).toFixed(1)}px`);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(follow);
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    follow();
    cleanups.push(() => {
      root.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    });

    // Cards lean toward a fine pointer and carry its light.
    if (!still && matchMedia('(pointer: fine)').matches) {
      const lean = (e: PointerEvent) => {
        const card = (e.target as Element | null)?.closest<HTMLElement>('[data-tilt]');
        if (!card) return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--tilt-x', `${((0.5 - y) * 7).toFixed(2)}deg`);
        card.style.setProperty('--tilt-y', `${((x - 0.5) * 9).toFixed(2)}deg`);
        card.style.setProperty('--light-x', `${(x * 100).toFixed(1)}%`);
        card.style.setProperty('--light-y', `${(y * 100).toFixed(1)}%`);
      };
      const rest = (e: PointerEvent) => {
        const card = (e.target as Element | null)?.closest<HTMLElement>('[data-tilt]');
        if (!card || card.contains(e.relatedTarget as Node | null)) return;
        for (const p of ['--tilt-x', '--tilt-y']) card.style.removeProperty(p);
      };
      root.addEventListener('pointermove', lean, { passive: true });
      root.addEventListener('pointerout', rest, { passive: true });
      cleanups.push(() => {
        root.removeEventListener('pointermove', lean);
        root.removeEventListener('pointerout', rest);
      });
    }
    return () => {
      for (const c of cleanups) c();
      root.classList.remove('site--moving');
    };
  }, [scroller]);
}
