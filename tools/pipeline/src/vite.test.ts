import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { REPO } from './paths';
import { serveModels } from './vite';

mkdirSync(join(REPO, '.build'), { recursive: true });
const dir = mkdtempSync(join(REPO, '.build', 'serve-test-'));
writeFileSync(join(dir, 'manifest.json'), '{}');
writeFileSync(join(dir, 'chest.abc123.glb'), 'glTF');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function get(url: string) {
  const res = { statusCode: 200, headers: {} as Record<string, string>, body: '', next: false };
  serveModels(dir)(
    { url } as IncomingMessage,
    {
      setHeader: (k: string, v: string) => {
        res.headers[k] = v;
      },
      end: (body?: Buffer) => {
        res.body = body ? body.toString() : '';
      },
      set statusCode(code: number) {
        res.statusCode = code;
      },
    } as unknown as ServerResponse,
    () => {
      res.next = true;
    },
  );
  return res;
}

describe('serving /models/', () => {
  it('serves the manifest uncached and the hashed glbs for ever', () => {
    expect(get('/models/manifest.json')).toMatchObject({
      body: '{}',
      headers: { 'Cache-Control': 'no-cache' },
    });
    const glb = get('/models/chest.abc123.glb?x=1');
    expect(glb.body).toBe('glTF');
    expect(glb.headers['Content-Type']).toBe('model/gltf-binary');
    expect(glb.headers['Cache-Control']).toContain('immutable');
  });

  it('answers 404 for what is not there or not a plain name, and leaves other paths alone', () => {
    expect(get('/models/nothing.glb').statusCode).toBe(404);
    expect(get('/models/..%2Fsecret.json').statusCode).toBe(404);
    expect(get('/models/sub/chest.glb').statusCode).toBe(404);
    expect(get('/models/chest.abc123.png').statusCode).toBe(404);
    expect(get('/src/main.tsx').next).toBe(true);
  });
});
