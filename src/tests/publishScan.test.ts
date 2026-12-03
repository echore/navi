import { describe, it, expect } from 'vitest';
import {
  parseNote,
  isMarkedForPublish,
  hashBody,
  cutAtMarker,
  classifyNotes,
  CUT_MARKER,
} from '../utils/publishScan';

const note = (props: string, body: string) => `---\n${props}\n---\n${body}`;

describe('parseNote', () => {
  it('splits Obsidian properties from the body', () => {
    const { props, body } = parseNote(note('发布: true\ntags:\n  - AI', '# Title\n\nText'));
    expect(props['发布']).toBe(true);
    expect(body).toBe('# Title\n\nText');
  });

  it('treats a note without properties as all body', () => {
    const { props, body } = parseNote('# Title\n\nText');
    expect(props).toEqual({});
    expect(body).toBe('# Title\n\nText');
  });
});

describe('isMarkedForPublish', () => {
  it('is true only for a ticked 发布 checkbox', () => {
    expect(isMarkedForPublish({ 发布: true })).toBe(true);
    expect(isMarkedForPublish({ 发布: false })).toBe(false);
    expect(isMarkedForPublish({})).toBe(false);
  });
});

describe('hashBody', () => {
  it('ignores line-ending and trailing-space differences', () => {
    expect(hashBody('a\r\nb  \n')).toBe(hashBody('a\nb'));
  });

  it('changes when the text changes', () => {
    expect(hashBody('a')).not.toBe(hashBody('b'));
  });
});

describe('cutAtMarker', () => {
  it('keeps only the text above the cut marker', () => {
    expect(cutAtMarker(`Final\n\n${CUT_MARKER}\n\nOld draft`)).toBe('Final');
  });

  it('returns null when there is no marker, so the agent decides', () => {
    expect(cutAtMarker('Final\n\n---\n\nOld draft')).toBeNull();
  });
});

describe('classifyNotes', () => {
  const posts = [
    { slug: 'managed', source: 'a.md', sourceHash: hashBody('A') },
    { slug: 'hand-made', source: 'b.md' },
  ];

  it('sorts marked notes into new, changed, unchanged and hand-made', () => {
    const result = classifyNotes(
      [
        { file: 'a.md', body: 'A' },
        { file: 'a2.md', body: 'new piece' },
        { file: 'b.md', body: 'B' },
      ],
      posts
    );
    expect(result.map((r) => [r.file, r.status, r.slug])).toEqual([
      ['a.md', 'unchanged', 'managed'],
      ['a2.md', 'new', undefined],
      ['b.md', 'hand-made', 'hand-made'],
    ]);
  });

  it('marks a managed post as changed when its source text changed', () => {
    const [r] = classifyNotes([{ file: 'a.md', body: 'A, edited' }], posts);
    expect(r.status).toBe('changed');
    expect(r.slug).toBe('managed');
  });
});

import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

describe('post sources', () => {
  it('no two posts come from the same note', () => {
    const dir = join(process.cwd(), 'src/content/posts');
    const sources = readdirSync(dir)
      .map((f) => readFileSync(join(dir, f), 'utf-8').match(/^source: "(.*)"$/m)?.[1])
      .filter(Boolean);
    expect(sources.length).toBeGreaterThanOrEqual(6);
    expect(new Set(sources).size).toBe(sources.length);
  });
});
