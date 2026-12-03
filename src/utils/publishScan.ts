// Which Obsidian notes are ticked 发布, and how they compare with posts on the site.
// Used by scripts/publish-scan.ts and the /publish skill.
import { createHash } from 'node:crypto';

/** Everything below this line in a note stays off the site. */
export const CUT_MARKER = '%% 以下不发 %%';

export type Props = Record<string, string | boolean>;

/** Split a note into its Obsidian properties (simple key: value lines) and body. */
export function parseNote(text: string): { props: Props; body: string } {
  const normalized = text.replace(/\r\n/g, '\n');
  const m = normalized.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { props: {}, body: normalized };
  const props: Props = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i <= 0 || /^\s/.test(line)) continue;
    const key = line.slice(0, i).trim();
    const raw = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    props[key] = raw === 'true' ? true : raw === 'false' ? false : raw;
  }
  return { props, body: normalized.slice(m[0].length) };
}

export function isMarkedForPublish(props: Props): boolean {
  return props['发布'] === true;
}

/** Short fingerprint of a note body; ticking 发布 or editing properties does not change it. */
export function hashBody(body: string): string {
  const clean = body
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .trim();
  return createHash('sha256').update(clean).digest('hex').slice(0, 16);
}

/** Text above the cut marker, or null when the note has none. */
export function cutAtMarker(body: string): string | null {
  const i = body.indexOf(CUT_MARKER);
  return i === -1 ? null : body.slice(0, i).trim();
}

export interface SitePost {
  slug: string;
  source?: string;
  sourceHash?: string;
}

export type NoteStatus =
  | 'new' // no post comes from this note yet
  | 'changed' // a post made by /publish exists, the note changed since
  | 'unchanged' // a post made by /publish exists, nothing to do
  | 'hand-made'; // a post exists but was edited by hand; never overwrite it

export interface ScanResult {
  file: string;
  status: NoteStatus;
  slug?: string;
  hash: string;
}

export function classifyNotes(notes: { file: string; body: string }[], posts: SitePost[]): ScanResult[] {
  return notes.map(({ file, body }) => {
    const hash = hashBody(body);
    const post = posts.find((p) => p.source === file);
    if (!post) return { file, status: 'new', hash };
    if (!post.sourceHash) return { file, status: 'hand-made', slug: post.slug, hash };
    return { file, status: post.sourceHash === hash ? 'unchanged' : 'changed', slug: post.slug, hash };
  });
}
