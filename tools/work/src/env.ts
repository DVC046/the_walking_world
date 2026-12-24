// Reads the clone's identity from .env (DEV_NAME, DEV_SLOT, DEV_LANE) without dependencies.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Identity {
  name: string;
  slot: number;
  lane?: string;
}

export function readDotEnv(root: string): Record<string, string> {
  const file = join(root, '.env');
  const out: Record<string, string> = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1] as string] = (m[2] as string).replace(/^["']|["']$/g, '');
  }
  return out;
}

export function identity(root: string): Identity {
  const env = { ...readDotEnv(root), ...process.env };
  const lane = env.DEV_LANE?.toUpperCase();
  return {
    name: (env.DEV_NAME ?? '').trim(),
    slot: Number(env.DEV_SLOT ?? 0) || 0,
    ...(lane ? { lane } : {}),
  };
}
