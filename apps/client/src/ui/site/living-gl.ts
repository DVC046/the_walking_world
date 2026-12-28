// A living painting (docs/systems/site.md#living-paintings): one WebGL 2 pass over a painting the page
// already shows as an <img>, drawn on a canvas laid over it. The painting's own colours say where
// what lives: its embers and gold flicker and shimmer with heat, its teal resonance (the colossus's
// core, the runes, the Resonator) breathes, the Hollow's violet throbs; light rays sweep through the
// dust, mist drifts low, embers rise, ash falls, teal motes float, lightning lights the clouds, the
// frame breathes and leans toward the pointer, which carries a faint lantern. After castle_of_echoes'
// living paintings. Nothing is painted twice: the texture is the <img>'s own decoded picture. At most a
// few run at once (a phone fewer); each draws only while on screen, and a lost context falls back to
// the <img>.

/** How a painting lives: each 0–1 (0 is off). */
export interface LivingLook {
  embers?: number;
  ash?: number;
  motes?: number;
  mist?: number;
  /** Fire, ember and gold flicker and heat shimmer. */
  fire?: number;
  /** The teal resonance's breathing. */
  glow?: number;
  /** The Hollow's violet glow throbbing. */
  hollow?: number;
  /** Light rays sweeping slowly through the dust from above. */
  rays?: number;
  lightning?: boolean;
  /** Leaning toward the pointer (and its lantern). */
  parallax?: number;
}

const VERTEX = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D u_img;
uniform vec2 u_res;
uniform vec4 u_fit;
uniform float u_time;
uniform vec2 u_pointer;
uniform float u_flash;
uniform vec4 u_a; // embers, ash, motes, mist
uniform vec4 u_b; // fire, glow, hollow, parallax
uniform float u_rays;
in vec2 v_uv;
out vec4 o;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}
// Particles in three layers of cells drifting along dir: their brightness.
float particles(vec2 v, float aspect, float t, float amount, float speed, float sway, float size, float seed) {
  float acc = 0.0;
  for (int l = 0; l < 3; l++) {
    float fl = float(l);
    float scale = 7.0 + fl * 6.0;
    vec2 p = vec2(v.x * aspect, v.y) * scale;
    p.y += t * speed * (1.0 + fl * 0.45) * scale * 0.1;
    p.x += sin(p.y * 0.4 + fl * 2.1 + seed + t * 0.6) * sway;
    vec2 cell = floor(p);
    float h = hash(cell + fl * 31.7 + seed);
    if (h > amount * 0.4) continue;
    vec2 off = vec2(hash(cell + 0.71), hash(cell + 1.37)) - 0.5;
    float r = length(fract(p) - 0.5 - off * 0.7);
    float s = size * (0.6 + 0.8 * hash(cell + 2.13)) * (1.0 - fl * 0.22);
    float twinkle = 0.55 + 0.45 * sin(t * (3.0 + 5.0 * h) + h * 40.0);
    acc += smoothstep(s, s * 0.15, r) * twinkle * (1.0 - fl * 0.2);
  }
  return acc;
}

void main() {
  vec2 v = v_uv;
  float aspect = u_res.x / u_res.y;
  float t = u_time;
  float near = mix(0.35, 1.0, v.y);
  vec2 drift = vec2(sin(t * 0.11), cos(t * 0.083)) * 0.004;
  vec2 lean = u_pointer * u_b.w * 0.012 * near;
  vec2 uv = ((v - 0.5) / 1.045 + 0.5 + drift + lean) * u_fit.xy + u_fit.zw;

  // Where the painting burns, from a blurred level: a soft mask for the heat's shimmer.
  vec3 soft = textureLod(u_img, uv, 4.5).rgb;
  float lumS = dot(soft, vec3(0.299, 0.587, 0.114));
  float warmS = smoothstep(0.16, 0.48, soft.r - soft.b) * smoothstep(0.22, 0.6, lumS);
  vec2 d = vec2(0.0);
  d.x += sin(uv.y * 95.0 + t * 5.0) * 0.0011 * warmS * u_b.x;
  d.y += sin(uv.x * 70.0 - t * 4.0) * 0.0007 * warmS * u_b.x;
  vec3 c = texture(u_img, uv + d).rgb;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));

  // Embers and gold flicker; the teal resonance breathes; the Hollow's violet throbs.
  float warm = smoothstep(0.18, 0.52, c.r - c.b) * smoothstep(0.28, 0.72, lum);
  float fl = noise(uv * vec2(13.0, 8.0) + vec2(0.0, t * 2.3)) * 0.7 + noise(vec2(t * 3.1, uv.x * 5.0)) * 0.3;
  c += c * warm * (fl - 0.42) * 0.95 * u_b.x;
  float teal = smoothstep(0.05, 0.28, min(c.g, c.b) - c.r) * smoothstep(0.22, 0.65, lum);
  c += c * teal * (0.5 + 0.5 * sin(t * 1.3 + fbm(uv * 3.0) * 6.0)) * 0.6 * u_b.y;
  float violet = smoothstep(0.04, 0.2, min(c.r, c.b) - c.g) * smoothstep(0.08, 0.22, c.b - c.r * 0.6) * smoothstep(0.1, 0.4, lum);
  float throb = pow(0.5 + 0.5 * sin(t * 2.1 + noise(uv * 6.0) * 5.0), 3.0);
  c += c * violet * throb * 0.9 * u_b.z;

  // Light rays sweep slowly through the dust from above, brightest where the painting is already lit.
  float ray = noise(vec2((v.x + v.y * 0.35) * 7.0 + t * 0.05, t * 0.03)) * noise(vec2((v.x + v.y * 0.35) * 3.1 - t * 0.03, 4.7));
  ray = smoothstep(0.18, 0.55, ray) * (1.0 - smoothstep(0.0, 0.85, v.y)) * smoothstep(0.2, 0.7, lum);
  c += ray * vec3(1.0, 0.84, 0.58) * 0.16 * u_rays;

  // Lightning in the clouds.
  float sky = (1.0 - smoothstep(0.12, 0.62, v.y)) * smoothstep(0.08, 0.45, lum);
  c += u_flash * sky * vec3(0.55, 0.62, 0.82) * (0.55 + 0.45 * fbm(uv * 4.0 + t));

  // Mist drifting low.
  float m = fbm(vec2(uv.x * 2.4 - t * 0.04, uv.y * 3.2 + t * 0.012));
  m = smoothstep(0.38, 0.86, m) * smoothstep(0.2, 1.0, v.y) * u_a.w;
  c = mix(c, 1.0 - (1.0 - c) * (1.0 - vec3(0.36, 0.4, 0.52)), m * 0.55);

  // Embers rise, ash falls, motes float.
  float e = particles(v, aspect, t, u_a.x, 0.9, 0.7, 0.07, 3.1) * mix(0.45, 1.0, v.y);
  c += e * vec3(1.0, 0.5, 0.16) * 1.4 + e * e * vec3(0.4, 0.3, 0.1);
  float a = particles(v, aspect, -t, u_a.y, 0.55, 1.4, 0.06, 7.7);
  c = mix(c, vec3(0.05, 0.05, 0.06), clamp(a, 0.0, 1.0) * 0.55);
  float mo = particles(v, aspect, t * 0.5, u_a.z, 0.5, 1.1, 0.055, 13.3);
  c += mo * vec3(0.31, 0.84, 0.8) * 0.9;

  // The pointer's lantern.
  vec2 q = (v - (u_pointer * 0.5 + 0.5)) * vec2(aspect, 1.0);
  c += vec3(0.31, 0.84, 0.8) * exp(-dot(q, q) * 10.0) * 0.07 * u_b.w;

  // Grain.
  c += (hash(v * u_res + fract(t * 7.0) * 91.0) - 0.5) * 0.022;
  o = vec4(c, 1.0);
}`;

/** Paintings drawing at once, at most (a phone's GPU and its context limit). */
const maxLive = () => (matchMedia('(pointer: coarse)').matches ? 3 : 6);
/** A canvas's pixels at most (a full-screen painting on a 4K display draws a little softer). */
const MAX_PIXELS = 2_400_000;
const live = new Set<LivingPainting>();

/** A small deterministic sequence for the lightning's timing (no Math.random). */
function sequence(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class LivingPainting {
  private readonly canvas: HTMLCanvasElement;
  private readonly image: HTMLImageElement;
  private readonly look: LivingLook;
  private readonly focus: readonly [number, number];
  private onFirstFrame: (() => void) | undefined;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private bitmap: ImageBitmap | null = null;
  private sizes: ResizeObserver | null = null;
  private size: [number, number] = [0, 0];
  private parallel = false;
  private ready = false;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private frame = 0;
  private started = 0;
  private lastDraw = 0;
  private pointer = [0, 0];
  private target = [0, 0];
  private flash = 0;
  private nextFlash = 0;
  private random: () => number;
  private readonly minFrame: number;
  private onPointer = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect();
    this.target = [
      Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)),
      Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)),
    ];
  };

  constructor(
    canvas: HTMLCanvasElement,
    image: HTMLImageElement,
    look: LivingLook,
    focus: readonly [number, number] = [0.5, 0.5],
    onFirstFrame?: () => void,
  ) {
    this.canvas = canvas;
    this.image = image;
    this.look = look;
    this.focus = focus;
    this.onFirstFrame = onFirstFrame;
    this.random = sequence(image.width * 7919 + image.height);
    this.minFrame = matchMedia('(pointer: coarse)').matches ? 1000 / 31 : 0;
  }

  /**
   * Starts drawing; false when it cannot (no WebGL 2, the limit reached). Nothing here blocks the
   * page: the program compiles in parallel where the driver can (KHR_parallel_shader_compile), the
   * painting reaches the GPU as an ImageBitmap made off the main thread, and the first frame waits
   * for both.
   */
  start(): boolean {
    if (this.gl) return true;
    if (live.size >= maxLive()) return false;
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    });
    if (!gl) return false;
    const program = compile(gl);
    if (!program) return false;
    this.gl = gl;
    this.program = program;
    this.parallel = gl.getExtension('KHR_parallel_shader_compile') !== null;
    this.canvas.addEventListener('webglcontextlost', this.lost);
    if ((this.look.parallax ?? 0) > 0)
      window.addEventListener('pointermove', this.onPointer, { passive: true });
    live.add(this);
    this.sizes = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box) this.size = [box.width, box.height];
    });
    this.sizes.observe(this.canvas);
    createImageBitmap(this.image).then(
      (bitmap) => {
        if (this.gl === gl) this.bitmap = bitmap;
        else bitmap.close();
      },
      () => this.stop(),
    );
    this.frame = requestAnimationFrame(this.draw);
    return true;
  }

  /** Stops drawing and frees the context (the <img> shows again). */
  stop(): void {
    cancelAnimationFrame(this.frame);
    this.sizes?.disconnect();
    this.sizes = null;
    window.removeEventListener('pointermove', this.onPointer);
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    live.delete(this);
    this.bitmap?.close();
    this.bitmap = null;
    this.ready = false;
    const gl = this.gl;
    if (!gl) return;
    gl.deleteTexture(this.texture);
    gl.deleteProgram(this.program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.gl = null;
  }

  /** Once the program has linked and the painting is decoded: the texture and the uniforms. */
  private prepare(gl: WebGL2RenderingContext): boolean {
    const program = this.program;
    if (!program || !this.bitmap) return false;
    // COMPLETION_STATUS_KHR: asking for the link status before it is done would wait for it.
    if (this.parallel && !gl.getProgramParameter(program, 0x91b1)) return false;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('[site] living painting:', gl.getProgramInfoLog(program));
      this.stop();
      return false;
    }
    for (const name of ['u_img', 'u_res', 'u_fit', 'u_time', 'u_pointer', 'u_flash', 'u_a', 'u_b', 'u_rays'])
      this.uniforms[name] = gl.getUniformLocation(program, name);
    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.bitmap);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.bitmap.close();
    this.bitmap = null;
    this.ready = true;
    this.started = performance.now();
    this.nextFlash = 3 + this.random() * 5;
    return true;
  }

  private lost = (e: Event) => {
    e.preventDefault();
    this.stop();
    this.canvas.dataset.lost = '';
  };

  private draw = (now: number) => {
    this.frame = requestAnimationFrame(this.draw);
    const gl = this.gl;
    if (!gl || now - this.lastDraw < this.minFrame) return;
    if (!this.ready && !this.prepare(gl)) return;
    const dt = Math.min(0.1, (now - (this.lastDraw || now)) / 1000);
    this.lastDraw = now;
    const t = (now - this.started) / 1000;
    this.resize(gl);

    const k = 1 - Math.exp(-dt * 3);
    this.pointer = [
      (this.pointer[0] ?? 0) + ((this.target[0] ?? 0) - (this.pointer[0] ?? 0)) * k,
      (this.pointer[1] ?? 0) + ((this.target[1] ?? 0) - (this.pointer[1] ?? 0)) * k,
    ];
    if (this.look.lightning) {
      this.nextFlash -= dt;
      if (this.nextFlash <= 0) {
        this.flash = 0.75 + this.random() * 0.4;
        // Now and then a second stroke follows close behind.
        this.nextFlash = this.random() < 0.4 ? 0.14 : 7 + this.random() * 11;
      }
      this.flash *= Math.exp(-dt * 9);
    }

    const u = this.uniforms;
    const l = this.look;
    // biome-ignore lint/correctness/useHookAtTopLevel: WebGL's useProgram, not a React hook
    gl.useProgram(this.program);
    gl.uniform1i(u.u_img ?? null, 0);
    gl.uniform2f(u.u_res ?? null, this.canvas.width, this.canvas.height);
    gl.uniform4fv(u.u_fit ?? null, this.fit());
    gl.uniform1f(u.u_time ?? null, t);
    gl.uniform2f(u.u_pointer ?? null, this.pointer[0] ?? 0, this.pointer[1] ?? 0);
    gl.uniform1f(u.u_flash ?? null, this.flash);
    gl.uniform4f(u.u_a ?? null, l.embers ?? 0, l.ash ?? 0, l.motes ?? 0, l.mist ?? 0);
    gl.uniform4f(u.u_b ?? null, l.fire ?? 0, l.glow ?? 0, l.hollow ?? 0, l.parallax ?? 0);
    gl.uniform1f(u.u_rays ?? null, l.rays ?? 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.onFirstFrame) {
      this.onFirstFrame();
      this.onFirstFrame = undefined;
    }
  };

  /** The canvas's pixels for its box (`size`, from the observer: reading the layout per frame forces it). */
  private resize(gl: WebGL2RenderingContext): void {
    const [w, h] = this.size;
    if (w === 0 || h === 0) return;
    let scale = Math.min(window.devicePixelRatio || 1, 2);
    if (w * h * scale * scale > MAX_PIXELS) scale = Math.sqrt(MAX_PIXELS / (w * h));
    const pw = Math.max(1, Math.round(w * scale));
    const ph = Math.max(1, Math.round(h * scale));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
      gl.viewport(0, 0, pw, ph);
    }
  }

  /** `object-fit: cover` at the focus: the image's uv = canvas uv × xy + zw. */
  private fit(): [number, number, number, number] {
    const ca = this.canvas.width / this.canvas.height;
    const ia = (this.image.naturalWidth || 1) / (this.image.naturalHeight || 1);
    if (ca > ia) {
      const h = ia / ca;
      return [1, h, 0, (1 - h) * this.focus[1]];
    }
    const w = ca / ia;
    return [w, 1, (1 - w) * this.focus[0], 0];
  }
}

/** Starts the program's compile and link without waiting for them (`prepare` checks the result). */
function compile(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
}
