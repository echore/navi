import { describe, it, expect } from 'vitest';
import { selectRelatedPosts } from '../utils/selectPosts';

function post(
  slug: string,
  date: string,
  extra: { tags?: string[]; series?: string; draft?: boolean; listed?: boolean } = {}
) {
  const { tags = [], ...rest } = extra;
  return { data: { slug, date: new Date(date), tags, ...rest } };
}

const posts = [
  post('infra-01', '2026-11-13', { tags: ['Learning AI'], series: 'Infra' }),
  post('infra-02', '2026-11-14', { tags: ['Learning AI'], series: 'Infra' }),
  post('infra-03', '2026-11-15', { tags: ['Learning AI'], series: 'Infra' }),
  post('mit', '2026-11-23', { tags: ['Learning AI'] }),
  post('mit-draft', '2026-11-30', { tags: ['Learning AI'], draft: true }),
  post('mit-hidden', '2026-11-29', { tags: ['Learning AI'], listed: false }),
  post('growth', '2026-08-11', { tags: ['Building 0→1'] }),
  post('side-hustle', '2026-01-12', { tags: ['Building 0→1'] }),
  post('scorecard', '2026-01-11', { tags: ['Thinking'] }),
];
const slugs = (list: { data: { slug: string } }[]) => list.map((p) => p.data.slug);

describe('selectRelatedPosts', () => {
  it('puts the same series first, then the same tag, newest first, at most three', () => {
    expect(slugs(selectRelatedPosts(posts[0], posts))).toEqual(['infra-03', 'infra-02', 'mit']);
  });

  it('never includes the post itself, drafts, or unlisted posts', () => {
    const picked = slugs(selectRelatedPosts(posts[3], posts));
    expect(picked).not.toContain('mit');
    expect(picked).not.toContain('mit-draft');
    expect(picked).not.toContain('mit-hidden');
  });

  it('falls back to the same tag when there is no series', () => {
    expect(slugs(selectRelatedPosts(posts[6], posts))).toEqual(['side-hustle']);
  });

  it('returns nothing when no other post shares a tag or series', () => {
    expect(selectRelatedPosts(posts[8], posts)).toEqual([]);
  });

  it('works for unlisted posts too', () => {
    expect(slugs(selectRelatedPosts(posts[5], posts))).toEqual(['mit', 'infra-03', 'infra-02']);
  });
});

// Needs `npm run build` first, like build.test.ts.
import { readFileSync } from 'fs';
import { join } from 'path';

describe('related posts on built pages', () => {
  const page = (slug: string) =>
    readFileSync(join(process.cwd(), 'dist/posts', slug, 'index.html'), 'utf-8');
  const relatedHrefs = (html: string) => {
    const block = html.match(/<nav class="related[\s\S]*?<\/nav>/)?.[0] ?? '';
    return [...block.matchAll(/href="\/posts\/([^"]+)"/g)].map((m) => m[1]);
  };

  it('links an AI infra note to the rest of its series', () => {
    // Several parts share a date, so check membership, not order.
    const hrefs = relatedHrefs(page('ai-infra-from-zero-01'));
    expect(hrefs).toHaveLength(3);
    for (const h of hrefs) expect(h).toMatch(/^ai-infra-from-zero-0[2-5]$/);
  });

  it('links a Building 0→1 post to other Building 0→1 posts', () => {
    // Which posts show depends on what is published, so check the tag, not names.
    const tagsOf = (slug: string) =>
      readFileSync(join(process.cwd(), 'src/content/posts', `${slug}.md`), 'utf-8').match(
        /^tags:.*$/m
      )?.[0] ?? '';
    const hrefs = relatedHrefs(page('study-abroad-agencies-are-not-good-business'));
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.length).toBeLessThanOrEqual(3);
    expect(hrefs).not.toContain('study-abroad-agencies-are-not-good-business');
    for (const h of hrefs) expect(tagsOf(h)).toContain('Building 0→1');
  });
});
