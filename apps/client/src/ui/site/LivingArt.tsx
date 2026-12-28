// A painting on the page (docs/systems/site.md#living-paintings): the <picture> (AVIF, WebP, the sizes the
// layout asks for, a blurred placeholder until it arrives), and over it, once it is near the screen and motion is
// welcome, the living canvas (living-gl.ts), faded in on its first frame and freed again a moment after it
// leaves. `upright` swaps in a portrait painting on tall screens.
import { type CSSProperties, type RefObject, useEffect, useRef } from 'react';
import { reducedMotion } from '../../settings/settings';
import { type ArtId, artSources } from './art';
import { type LivingLook, LivingPainting } from './living-gl';

/** Tall screens (a phone held upright) take the `upright` painting. */
const UPRIGHT = '(max-aspect-ratio: 4/5)';

interface Props {
  id: ArtId;
  upright?: ArtId;
  /** Omitted: a still painting. */
  look?: LivingLook;
  sizes?: string;
  alt?: string;
  /** Where the painting stays in view when its box crops it (`object-position`, 0–1). */
  focus?: readonly [number, number];
  priority?: boolean;
  className?: string;
}

export function LivingArt({
  id,
  upright,
  look,
  sizes = '100vw',
  alt = '',
  focus = [0.5, 0.5],
  priority = false,
  className = '',
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useLiving(box, img, canvas, look, focus);
  const s = artSources(id);
  const tall = upright ? artSources(upright) : null;
  const style = {
    backgroundImage: `url(${s.blur})`,
    '--focus': `${focus[0] * 100}% ${focus[1] * 100}%`,
  } as CSSProperties;
  return (
    <div ref={box} className={`site-art ${className}`} style={style} data-art={id}>
      <picture>
        {tall?.avif ? <source media={UPRIGHT} type="image/avif" srcSet={tall.avif} sizes={sizes} /> : null}
        {tall ? <source media={UPRIGHT} type="image/webp" srcSet={tall.webp} sizes={sizes} /> : null}
        {s.avif ? <source type="image/avif" srcSet={s.avif} sizes={sizes} /> : null}
        <img
          ref={img}
          className="site-art__img"
          src={s.src}
          srcSet={s.webp}
          sizes={sizes}
          width={s.width}
          height={s.height}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
        />
      </picture>
      {look ? <canvas ref={canvas} className="site-art__gl" /> : null}
    </div>
  );
}

/** Runs the living canvas while the painting is near the screen. */
function useLiving(
  box: RefObject<HTMLDivElement | null>,
  img: RefObject<HTMLImageElement | null>,
  canvas: RefObject<HTMLCanvasElement | null>,
  look: LivingLook | undefined,
  focus: readonly [number, number],
): void {
  const [fx, fy] = focus;
  useEffect(() => {
    const el = box.current;
    const image = img.current;
    const surface = canvas.current;
    if (!look || !el || !image || !surface || reducedMotion() || typeof IntersectionObserver !== 'function')
      return;
    let painting: LivingPainting | null = null;
    let leaving = 0;
    let idle = 0;
    let gone = false;
    const begin = () => {
      if (gone || painting) return;
      const p = new LivingPainting(surface, image, look, [fx, fy], () => {
        el.dataset.alive = '';
      });
      if (p.start()) painting = p;
    };
    const wake = () => {
      window.clearTimeout(leaving);
      if (painting) return;
      const ready = image.complete && image.naturalWidth > 0 ? image.decode() : loaded(image);
      ready.then(
        () => {
          // After the page's own work: the texture's upload takes a frame.
          idle =
            typeof requestIdleCallback === 'function'
              ? requestIdleCallback(begin, { timeout: 600 })
              : window.setTimeout(begin, 60);
        },
        () => {},
      );
    };
    const sleep = () => {
      leaving = window.setTimeout(() => {
        delete el.dataset.alive;
        painting?.stop();
        painting = null;
      }, 1500);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) (e.isIntersecting ? wake : sleep)();
      },
      { rootMargin: '120px 0px' },
    );
    io.observe(el);
    return () => {
      gone = true;
      io.disconnect();
      window.clearTimeout(leaving);
      if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idle);
      window.clearTimeout(idle);
      painting?.stop();
      delete el.dataset.alive;
    };
  }, [box, img, canvas, look, fx, fy]);
}

function loaded(image: HTMLImageElement): Promise<void> {
  return new Promise((resolve, reject) => {
    image.addEventListener('load', () => resolve(), { once: true });
    image.addEventListener('error', () => reject(new Error('painting failed')), { once: true });
  });
}
