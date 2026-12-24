// Sizes a card's read set: the docs (or doc sections, `file.md#anchor`) it lists, in bytes and an
// estimate of tokens (≈ bytes / 4 for English prose and code).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ReadItem {
  ref: string;
  bytes: number;
  missing: boolean;
}

export function slug(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
}

/** The text of a markdown section: from its heading to the next heading of the same or a higher level. */
export function section(text: string, anchor: string): string | undefined {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /^#{1,6} /.test(l) && slug(l.replace(/^#+ /, '')) === anchor);
  if (start < 0) return undefined;
  const level = (lines[start]?.match(/^#+/)?.[0].length ?? 1) as number;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i]?.match(/^(#+) /);
    if (m && (m[1] as string).length <= level) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join('\n');
}

export function measureReadSet(root: string, refs: string[]): ReadItem[] {
  return refs.map((ref) => {
    const [path, anchor] = ref.split('#') as [string, string | undefined];
    const file = join(root, path);
    if (!existsSync(file)) return { ref, bytes: 0, missing: true };
    const text = readFileSync(file, 'utf8');
    if (!anchor) return { ref, bytes: Buffer.byteLength(text), missing: false };
    const part = section(text, anchor);
    return { ref, bytes: part ? Buffer.byteLength(part) : 0, missing: part === undefined };
  });
}

export const tokens = (bytes: number): number => Math.round(bytes / 4);
