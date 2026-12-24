// Notes between the people on the board (docs/project/collaboration.md#talking): questions, waits,
// information and replies, one file each in work/notes/<id>.md, so two people never edit the same
// file. A question stays open until someone replies; a wait until a reply, until the card it waits
// on is done, or until its own card is no longer claimed.
import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Board } from './state.ts';
import { readRecord } from './state.ts';

export const NOTE_KINDS = ['question', 'wait', 'info', 'reply'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export interface Note {
  id: string;
  kind: NoteKind;
  by: string;
  /** ISO time, minutes. */
  at: string;
  /** A person or `all`. */
  to?: string;
  card?: string;
  /** What a wait waits on: a card id or a person. */
  on?: string;
  /** The note a reply answers. */
  re?: string;
  text: string;
}

export interface Me {
  name: string;
  slot: number;
}

export const CARD_ID = /^M\d+\.[A-DG]\d+[a-z]?$/;

export function loadNotes(root: string): Note[] {
  const dir = join(root, 'work', 'notes');
  if (!existsSync(dir)) return [];
  const notes: Note[] = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.md') || name === 'README.md') continue;
    const f = readRecord(readFileSync(join(dir, name), 'utf8'));
    const kind = f.kind as NoteKind;
    if (!NOTE_KINDS.includes(kind)) continue;
    notes.push({
      id: f.id ?? name.replace(/\.md$/, ''),
      kind,
      by: f.by ?? '?',
      at: f.at ?? '',
      text: f.text ?? '',
      ...(f.to ? { to: f.to } : {}),
      ...(f.card ? { card: f.card } : {}),
      ...(f.on ? { on: f.on } : {}),
      ...(f.re ? { re: f.re } : {}),
    });
  }
  return notes.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}

export function newNoteId(by: string, taken: (id: string) => boolean): string {
  for (;;) {
    const id = `${by.toLowerCase().replace(/[^a-z0-9]+/g, '')}-${randomBytes(2).toString('hex')}`;
    if (!taken(id)) return id;
  }
}

export function isOpen(note: Note, notes: readonly Note[], board: Board): boolean {
  if (note.kind !== 'question' && note.kind !== 'wait') return false;
  if (notes.some((n) => n.re === note.id)) return false;
  if (note.kind === 'wait') {
    if (note.on && CARD_ID.test(note.on) && board.done.has(note.on)) return false;
    if (note.card && !board.claims.has(note.card)) return false;
  }
  return true;
}

/** Cards the person holds: claimed by them (in this slot, when the claim names one) or shared with them. */
export function holds(board: Board, id: string, me: Me): boolean {
  const claim = board.claims.get(id);
  if (!claim) return false;
  const shared = (claim.fields.with ?? '').split(',').map((s) => s.trim());
  if (shared.includes(me.name)) return true;
  const slot = claim.fields.slot;
  return claim.by === me.name && (slot === undefined || slot === '' || Number(slot) === me.slot);
}

/** Whether a note is for this person: to them or all, on a card they hold, waiting on them, or a reply to them. */
export function concerns(note: Note, me: Me, notes: readonly Note[], board: Board): boolean {
  if (note.by === me.name) return false;
  if (note.to === me.name || note.to === 'all') return true;
  if (note.on === me.name || (note.on && holds(board, note.on, me))) return true;
  if (note.card && holds(board, note.card, me)) return true;
  if (note.re && notes.some((n) => n.id === note.re && n.by === me.name)) return true;
  return false;
}

/** One line: `? id  by → to · card · 2h ago: text`; the text cut to `width` (the board), whole elsewhere. */
export function formatNote(note: Note, now = Date.now(), width = Number.POSITIVE_INFINITY): string {
  const icon = { question: '?', wait: '⏸', info: '✉', reply: '↩' }[note.kind];
  const target = note.kind === 'wait' ? ` waits on ${note.on}` : note.to ? ` → ${note.to}` : '';
  const where = note.card ? ` · ${note.card}` : '';
  const re = note.re ? ` · re ${note.re}` : '';
  const text = note.text.length > width ? `${note.text.slice(0, width - 1)}…` : note.text;
  return `${icon} ${note.id}  ${note.by}${target}${where}${re} · ${ageOf(note.at, now)}: ${text}`;
}

function ageOf(at: string, now: number): string {
  const t = Date.parse(at.length === 16 ? `${at}Z` : at);
  if (!Number.isFinite(t)) return '?';
  const m = Math.max(1, Math.round((now - t) / 60_000));
  return m < 60 ? `${m}m ago` : m < 48 * 60 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
}
