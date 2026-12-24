import { describe, expect, it } from 'vitest';
import { wantsWebGL2 } from './probe-store';

describe('the renderer probe', () => {
  it('forces the WebGL 2 fallback only when asked', () => {
    expect(wantsWebGL2('?gl=webgl2')).toBe(true);
    expect(wantsWebGL2('?lang=qps&gl=webgl2')).toBe(true);
    expect(wantsWebGL2('?gl=webgpu')).toBe(false);
    expect(wantsWebGL2('')).toBe(false);
  });
});
