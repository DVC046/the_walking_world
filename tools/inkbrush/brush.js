// Shattered Ink (ADR 0026): the seeded canvas brush. Runs in a page (tools/inkbrush/ink.mjs, `pnpm ink`):
// window.makeInk(colours) returns { name: WebP data URL }. Masks are white on transparent (tokens colour them).
// Deterministic: every texture has its own seed. The ink is the ash of the Shattered Expanse; the veins are
// the Worldroots; the shards are the crystals that grow on the colossus and the builders' broken gold.
(() => {
  const rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')];
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const noise1 = (r, n = 32) => {
    const v = Array.from({ length: n + 1 }, () => r() * 2 - 1);
    return (u) => {
      const x = Math.max(0, Math.min(0.9999, u)) * n;
      const i = Math.floor(x);
      const f = x - i;
      const s = f * f * (3 - 2 * f);
      return lerp(v[i], v[i + 1], s);
    };
  };

  /** A dry-brush stroke across the canvas: a solid body of bristles, dry streaks, frayed ends. */
  function strokeOn(ctx, r, x0, x1, cy, half, opt = {}) {
    const { taper = 'flat', fray = 1, bristles = 120, dry = 1, wobble = 1, tilt = 0 } = opt;
    const len = x1 - x0;
    const top = noise1(r, 10);
    const bot = noise1(r, 10);
    const bend = noise1(r, 4);
    const profile = (u) => {
      if (taper === 'point') return Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.55;
      if (taper === 'flick') return Math.min(1, u * 6) ** 0.5 * Math.max(0, 1 - u) ** 0.7;
      return Math.min(1, u * 14 + 0.35, (1 - u) * 10 + 0.25);
    };
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#fff';
    for (let b = 0; b < bristles; b++) {
      const t = b / (bristles - 1);
      const edge = Math.abs(t - 0.5) * 2;
      const start = r() * fray * len * (0.015 + 0.08 * edge * edge) + r() ** 3 * fray * len * 0.04;
      const end =
        len -
        r() * fray * len * (0.02 + 0.12 * edge * edge) -
        r() ** 3 * fray * len * 0.07 -
        (r() < 0.1 * dry ? r() * len * 0.25 : 0);
      const w = (1.1 + r() * 2.8) * (half / 40);
      const alpha = 0.78 + r() * 0.22;
      const steps = Math.max(16, Math.round(len / 8));
      let gap = false;
      let prev = null;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = x0 + start + (end - start) * u;
        const uu = (x - x0) / len;
        const p = profile(uu);
        const off = (t - 0.5) * 2;
        const edgeN = off < 0 ? top(uu) : bot(uu);
        const y =
          cy +
          off * half * p * (1 + 0.07 * edgeN * edge) +
          bend(uu) * half * 0.07 * wobble +
          tilt * (uu - 0.5) * half * 2 +
          (r() - 0.5) * 0.6;
        if (dry && edge > 0.55 && uu > 0.5 && r() < 0.025 * dry) gap = !gap;
        if (prev && !gap) {
          const k = Math.min(1, u * 7, (1 - u) * 4);
          ctx.lineWidth = Math.max(0.5, w * (0.25 + 0.75 * k));
          ctx.globalAlpha = alpha * (0.45 + 0.55 * k);
          ctx.beginPath();
          ctx.moveTo(prev[0], prev[1]);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        prev = [x, y];
      }
    }
    ctx.globalCompositeOperation = 'destination-out';
    const streaks = Math.round(bristles * 0.35 * dry);
    for (let k = 0; k < streaks; k++) {
      const t = r();
      const off = (t - 0.5) * 2;
      const a = x0 + r() * len * 0.8;
      const b = a + len * (0.08 + r() * 0.45);
      ctx.globalAlpha = 0.25 + r() * 0.55;
      ctx.lineWidth = 0.5 + r() * 1.3;
      ctx.beginPath();
      for (let s = 0; s <= 16; s++) {
        const x = lerp(a, b, s / 16);
        const uu = (x - x0) / len;
        const y =
          cy +
          off * half * profile(uu) * 0.92 +
          bend(uu) * half * 0.07 * wobble +
          tilt * (uu - 0.5) * half * 2;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function stroke(seed, w, h, opt) {
    const [c, ctx] = canvas(w, h);
    const r = rng(seed);
    strokeOn(ctx, r, w * 0.015, w * 0.985, h / 2, h * 0.34, opt);
    return c;
  }

  /** A wash: horizontal strokes stacked into a block with ragged sides (for 9-slice masks). */
  function wash(seed, w, h, rows = 9, opt = {}) {
    const [c, ctx] = canvas(w, h);
    const r = rng(seed);
    const pad = w * 0.04;
    for (let i = 0; i < rows; i++) {
      const cy = pad + ((h - 2 * pad) * (i + 0.5)) / rows + (r() - 0.5) * 6;
      const half = ((h - 2 * pad) / rows) * (0.85 + r() * 0.3);
      const x0 = pad * (0.2 + r() * 1.2);
      const x1 = w - pad * (0.2 + r() * 1.2);
      strokeOn(ctx, r, x0, x1, cy, half, { fray: 0.5, bristles: 70, dry: opt.dry ?? 0.8, wobble: 0.3 });
    }
    // a solid core, so text never sits on a streak
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.fillRect(w * 0.12, h * 0.12, w * 0.76, h * 0.76);
    ctx.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 26; k++) {
      ctx.globalAlpha = 0.06 + r() * 0.12;
      ctx.lineWidth = 0.6 + r();
      const y = h * (0.12 + r() * 0.76);
      const a = w * (0.1 + r() * 0.5);
      ctx.beginPath();
      ctx.moveTo(a, y);
      ctx.lineTo(a + w * (0.1 + r() * 0.35), y + (r() - 0.5) * 3);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    return c;
  }

  /** A brushed ring (an open enso when `open`). */
  function ring(seed, size, thick, open = 0) {
    const [c, ctx] = canvas(size, size);
    const r = rng(seed);
    const cx = size / 2;
    const R = size / 2 - thick - 4;
    const n = noise1(r, 16);
    ctx.strokeStyle = '#fff';
    ctx.lineCap = 'round';
    const a0 = -Math.PI / 2 + open * 0.6;
    const a1 = a0 + Math.PI * 2 * (1 - open);
    for (let b = 0; b < 60; b++) {
      const t = b / 59 - 0.5;
      const edge = Math.abs(t) * 2;
      const s = a0 + r() * 0.25 * edge * (open ? 1 : 0.4);
      const e = a1 - r() * 0.5 * edge * (open ? 1.2 : 0.3);
      ctx.lineWidth = 1 + r() * 2.4;
      ctx.globalAlpha = 0.7 + r() * 0.3;
      ctx.beginPath();
      for (let k = 0; k <= 160; k++) {
        const a = lerp(s, e, k / 160);
        const u = (a - a0) / (a1 - a0);
        const taperW = open ? Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.4 : 1;
        const rr = R + t * thick * taperW * (1 + 0.25 * n(u)) + n((u + 0.3) % 1) * thick * 0.15;
        const x = cx + Math.cos(a) * rr;
        const y = cx + Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return c;
  }

  /** One root: a tapering, wandering line that branches; each branch thinner and shorter. */
  function rootOn(ctx, r, x, y, ang, len, w, depth, opt) {
    const { maxDepth = 4, branchP = 0.3, pull = 0, bounds } = opt;
    if (depth > maxDepth || len < 6 || w < 0.35) return;
    const steps = Math.max(8, Math.round(len / 6));
    const wander = noise1(r, 6);
    let px = x;
    let py = y;
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      ang += wander(u) * 0.09 + (r() - 0.5) * 0.05;
      // roots lean back toward their line (pull > 0) so a band stays a band
      if (pull && bounds) ang += ((bounds.cy - py) / bounds.h) * pull * 0.12;
      const nx = px + (Math.cos(ang) * len) / steps;
      const ny = py + (Math.sin(ang) * len) / steps;
      ctx.lineWidth = Math.max(0.35, w * (1 - u * 0.85));
      ctx.globalAlpha = 0.75 + 0.25 * (1 - depth / (maxDepth + 1));
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      px = nx;
      py = ny;
      if (r() < (branchP / steps) * 4 && s < steps - 1) {
        const side = r() < 0.5 ? -1 : 1;
        rootOn(
          ctx,
          r,
          px,
          py,
          ang + side * (0.45 + r() * 0.75),
          len * (0.25 + r() * 0.3),
          w * (1 - u * 0.85) * 0.6,
          depth + 1,
          opt,
        );
      }
    }
    // a seed of light at some tips
    if (depth > 0 && r() < 0.35) {
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.8, w * 1.4), 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
  }

  /** A band of Worldroots: one main root along the band, tendrils off it (under headings and rules). */
  function roots(seed, w, h) {
    const [c, ctx] = canvas(w, h);
    const r = rng(seed);
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.lineCap = 'round';
    const n = noise1(r, 7);
    const cy = h / 2;
    const yAt = (u) => cy + n(u) * h * 0.16;
    const wAt = (u) => h * 0.085 * Math.min(1, u * 8 + 0.4, (1 - u) * 3 + 0.15);
    // the main root
    const steps = 220;
    for (let s = 1; s <= steps; s++) {
      const u0 = (s - 1) / steps;
      const u1 = s / steps;
      ctx.lineWidth = wAt(u1);
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.moveTo(u0 * w, yAt(u0));
      ctx.lineTo(u1 * w, yAt(u1));
      ctx.stroke();
    }
    // tendrils leave it forward, curl back toward the line's direction, and thin to a hair
    const tendril = (x, y, ang, len, wid, depth) => {
      let px = x;
      let py = y;
      const k = Math.max(8, Math.round(len / 5));
      for (let s = 1; s <= k; s++) {
        const u = s / k;
        ang += (r() - 0.5) * 0.12 - ang * 0.05;
        const nx = px + (Math.cos(ang) * len) / k;
        const ny = py + (Math.sin(ang) * len) / k;
        ctx.lineWidth = Math.max(0.4, wid * (1 - u));
        ctx.globalAlpha = 0.85 - u * 0.3;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        px = nx;
        py = ny;
        if (depth === 0 && s === Math.round(k * 0.45) && r() < 0.5) {
          tendril(
            px,
            py,
            ang + (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.3),
            len * 0.45,
            wid * (1 - u) * 0.7,
            1,
          );
        }
      }
      if (r() < 0.3) {
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(px, py, 1.1 + r() * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    for (let x = 30 + r() * 30; x < w * 0.92; x += 34 + r() * 60) {
      const u = x / w;
      const side = r() < 0.5 ? -1 : 1;
      tendril(x, yAt(u), side * (0.3 + r() * 0.35), 40 + r() * 110, wAt(u) * 0.6, 0);
    }
    ctx.globalAlpha = 1;
    return c;
  }

  /** Roots growing in from a corner (on panels, in place of a crack). */
  function rootCorner(seed, size) {
    const [c, ctx] = canvas(size, size);
    const r = rng(seed);
    ctx.strokeStyle = '#fff';
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      rootOn(
        ctx,
        r,
        size * 0.01,
        size * 0.01,
        0.2 + (k / 3) * 1.15 + (r() - 0.5) * 0.2,
        size * (0.55 + r() * 0.35),
        5 - k * 0.6,
        0,
        {
          maxDepth: 4,
          branchP: 0.7,
        },
      );
    }
    ctx.globalAlpha = 1;
    return c;
  }

  const CRYSTAL = ['#93f2e6', '#3cc9b8', '#6fe6ff', '#d6fbf5', '#5fd8c8'];
  const GOLD = ['#f3d991', '#d8b56a', '#fff1c4', '#c99a45'];
  const HOLLOW = ['#a46bff', '#c9a8ff', '#7a45d6', '#e2445f'];
  const EMBER = ['#ff6a3d', '#ffb27a', '#ffcf6e'];
  function shade(hex, k) {
    const n = Number.parseInt(hex.slice(1), 16);
    const f = (v) =>
      Math.round(v * k)
        .toString(16)
        .padStart(2, '0');
    return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
  }
  /** A crystal shard: a long faceted kite with a lit facet and a glow. */
  function shardOn(ctx, r, x, y, len, ang, colour, glow = 10) {
    const wid = len * (0.12 + r() * 0.16);
    const tip = [x + Math.cos(ang) * len, y + Math.sin(ang) * len];
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const mid = 0.25 + r() * 0.3;
    const p1 = [x + Math.cos(ang) * len * mid + nx * wid, y + Math.sin(ang) * len * mid + ny * wid];
    const p2 = [
      x + Math.cos(ang) * len * (mid + 0.1) - nx * wid * 0.7,
      y + Math.sin(ang) * len * (mid + 0.1) - ny * wid * 0.7,
    ];
    const tail = [x - Math.cos(ang) * len * 0.12, y - Math.sin(ang) * len * 0.12];
    ctx.save();
    ctx.shadowColor = colour;
    ctx.shadowBlur = glow;
    const g = ctx.createLinearGradient(p1[0], p1[1], p2[0], p2[1]);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, colour);
    g.addColorStop(1, shade(colour, 0.42));
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.93;
    ctx.beginPath();
    ctx.moveTo(...tail);
    ctx.lineTo(...p1);
    ctx.lineTo(...tip);
    ctx.lineTo(...p2);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(...tail);
    ctx.lineTo(...tip);
    ctx.stroke();
    ctx.restore();
  }
  /** Shards flung one way (to sit at a stroke's end). */
  function shards(seed, w, h, palette, n = 14, opt = {}) {
    const [c, ctx] = canvas(w, h);
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const t = r();
      const x = w * (0.05 + t * 0.85);
      const y = h * (0.5 + (r() - 0.5) * (0.25 + t * 0.6));
      const len = (opt.size ?? 70) * (1.1 - t * 0.75) * (0.5 + r() * 0.7);
      const ang = (r() - 0.5) * 0.9 + (opt.angle ?? 0);
      shardOn(ctx, r, x, y, len, ang, palette[Math.floor(r() * palette.length)], opt.glow ?? 10);
    }
    return c;
  }
  /** A burst: shards flung out from the middle (a discovery). */
  function burst(seed, size, palette, n = 26) {
    const [c, ctx] = canvas(size, size);
    const r = rng(seed);
    const cx = size / 2;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const d = size * (0.14 + r() * 0.3);
      const len = size * (0.03 + r() * 0.07);
      shardOn(
        ctx,
        r,
        cx + Math.cos(a) * d,
        cx + Math.sin(a) * d,
        len,
        a + (r() - 0.5) * 0.4,
        palette[Math.floor(r() * palette.length)],
        8,
      );
    }
    return c;
  }
  /** A cluster of crystals growing up from a base, like those on the colossus's shoulders. */
  function cluster(seed, w, h, palette) {
    const [c, ctx] = canvas(w, h);
    const r = rng(seed);
    for (let i = 0; i < 9; i++) {
      const x = w * (0.3 + r() * 0.4);
      const len = h * (0.35 + r() * 0.5) * (i < 3 ? 1 : 0.7);
      const ang = -Math.PI / 2 + (r() - 0.5) * 1.1;
      shardOn(ctx, r, x, h * 0.92, len, ang, palette[Math.floor(r() * palette.length)], 14);
    }
    return c;
  }

  /** The title splash: a big wash, a long flick across it, spatter. */
  function splash(seed, w, h) {
    const [c, ctx] = canvas(w, h);
    const r = rng(seed);
    for (let i = 0; i < 7; i++) {
      const cy = h * (0.22 + i * 0.095) + (r() - 0.5) * 12;
      strokeOn(ctx, r, w * (0.04 + r() * 0.1), w * (0.86 + r() * 0.1), cy, h * 0.075, {
        fray: 1.6,
        bristles: 90,
        dry: 1.3,
        wobble: 0.6,
      });
    }
    strokeOn(ctx, r, w * 0.3, w * 0.97, h * 0.2, h * 0.04, {
      taper: 'flick',
      fray: 1,
      bristles: 50,
      tilt: -0.9,
    });
    for (let k = 0; k < 160; k++) {
      const a = r() * Math.PI * 2;
      const d = 0.42 + r() * 0.12;
      const x = w / 2 + Math.cos(a) * w * d;
      const y = h / 2 + Math.sin(a) * h * d * 0.9;
      ctx.globalAlpha = 0.5 + r() * 0.5;
      ctx.beginPath();
      ctx.arc(x, y, 0.6 + r() * r() * 5, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return c;
  }

  /** Spatter: ash flicked off a stroke. */
  function splat(seed, size) {
    const [c, ctx] = canvas(size, size);
    const r = rng(seed);
    ctx.fillStyle = '#fff';
    for (let k = 0; k < 90; k++) {
      const a = r() * Math.PI * 2;
      const d = size * 0.45 * r() ** 0.6;
      const rad = (1 - d / (size * 0.45)) * 9 * r() + 0.8;
      ctx.globalAlpha = 0.6 + r() * 0.4;
      ctx.beginPath();
      ctx.ellipse(
        size / 2 + Math.cos(a) * d,
        size / 2 + Math.sin(a) * d,
        rad,
        rad * (0.4 + r() * 0.6),
        a,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return c;
  }

  /** A painted grain: soft noise with hair-fine streaks (soft-light over ink and stone). */
  function grain(seed, size) {
    const [c, ctx] = canvas(size, size);
    const r = rng(seed);
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const v = 128 + (r() - 0.5) * 50;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    for (let k = 0; k < 140; k++) {
      ctx.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 0.5 + r();
      const x = r() * size;
      const y = r() * size;
      const L = 20 + r() * 80;
      const a = (r() - 0.5) * 0.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L);
      ctx.stroke();
    }
    return c;
  }

  /** Draws `src` at `w` × `h` (smoothed: the brush is drawn large and kept small). */
  function scaled(src, w, h) {
    const [c, ctx] = canvas(w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, w, h);
    return c;
  }

  /**
   * A wash tinted for `border-image` (painted around a box, never clipped by its own scrolling): the mask filled
   * from `top` to `bottom`, the grain laid over in soft light, at `alpha`.
   */
  function tinted(mask, grainTile, top, bottom, alpha) {
    const [c, ctx] = canvas(mask.width, mask.height);
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ctx.createPattern(grainTile, 'repeat');
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    return c;
  }

  /**
   * The recipe (ADR 0026): each texture's name, how it is drawn (its seed in the call), the size it is kept at and
   * its WebP quality. Masks are white on transparent and take their colour from tokens.css; the washes are tinted
   * here with the tokens `colours` gives (tools/inkbrush/ink.mjs reads them from tokens.css), the shards drawn in
   * the colours of the world. Add a texture: a line here, then `pnpm ink`.
   */
  const RECIPE = [
    ['stroke', () => stroke(11, 1024, 160, { fray: 1.2 }), [512, 80], 0.8],
    ['stroke-point', () => stroke(23, 1024, 160, { taper: 'point', fray: 0.8 }), [512, 80], 0.8],
    ['stroke-wide', () => stroke(37, 1024, 200, { fray: 0.7, bristles: 150, dry: 0.6 }), [512, 100], 0.8],
    ['stroke-thin', () => stroke(41, 1024, 96, { fray: 1.4, bristles: 90 }), [512, 48], 0.8],
    [
      'rule',
      () => stroke(53, 1024, 28, { taper: 'point', fray: 0.6, bristles: 40, dry: 1.4 }),
      [512, 14],
      0.8,
    ],
    ['roots', () => roots(97, 1024, 88), [512, 44], 0.8],
    ['roots-corner', () => rootCorner(89, 256), [160, 160], 0.8],
    ['ring', () => ring(71, 256, 12), [128, 128], 0.8],
    ['ring-open', () => ring(73, 256, 9, 0.08), [128, 128], 0.8],
    ['grain', () => grain(137, 128), [128, 128], 0.5],
    ['shards-crystal', () => shards(107, 400, 140, CRYSTAL, 14), [240, 84], 0.8],
    ['shards-hollow', () => shards(113, 400, 140, HOLLOW, 12), [200, 70], 0.8],
    ['shards-ember', () => shards(117, 400, 140, EMBER, 10), [200, 70], 0.8],
    ['burst-gold', () => burst(127, 512, GOLD), [256, 256], 0.75],
    ['splash', () => splash(79, 1600, 900), [400, 225], 0.7],
    [
      'wash-ink',
      (k) => tinted(wash(61, 512, 512, 9), grain(137, 256), k.inkTop, k.inkBottom, 0.95),
      [256, 256],
      0.7,
    ],
    [
      'wash-stone',
      (k) => tinted(wash(61, 512, 512, 9), grain(137, 256), k.stoneTop, k.stoneBottom, 0.97),
      [256, 256],
      0.7,
    ],
  ];

  /** Every texture as a WebP data URL, by name. */
  window.makeInk = (colours) =>
    Object.fromEntries(
      RECIPE.map(([name, draw, [w, h], quality]) => [
        name,
        scaled(draw(colours), w, h).toDataURL('image/webp', quality),
      ]),
    );

  /** Every brush and palette by name, for a recipe line still to come. */
  window.inkBrushes = {
    stroke,
    wash,
    ring,
    roots,
    rootCorner,
    shards,
    burst,
    cluster,
    splash,
    splat,
    grain,
    palettes: { CRYSTAL, GOLD, HOLLOW, EMBER },
  };
})();
