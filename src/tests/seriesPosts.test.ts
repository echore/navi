import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { selectSeriesPosts } from '../utils/selectPosts';

function post(slug: string, date: string, extra: { series?: string; draft?: boolean; listed?: boolean } = {}) {
  return { data: { slug, date: new Date(date), tags: [], series: 'Curiosity Project', ...extra } };
}

describe('selectSeriesPosts', () => {
  const overview = post('overview', '2026-12-02');
  const posts = [
    post('latest', '2026-12-08T15:45'),
    overview,
    post('first-of-day', '2026-12-08T15:31'),
    post('other-series', '2026-12-05', { series: 'AI Infra' }),
    post('no-series', '2026-12-05', { series: undefined }),
    post('draft', '2026-12-06', { draft: true }),
    post('unlisted', '2026-12-06', { listed: false }),
    post('middle', '2026-12-08T15:33'),
  ];

  it('lists the whole series oldest first, ordering same-day posts by time', () => {
    expect(selectSeriesPosts(overview, posts).map((p) => p.data.slug)).toEqual([
      'overview',
      'first-of-day',
      'middle',
      'latest',
    ]);
  });

  it('returns nothing for a post with no series', () => {
    expect(selectSeriesPosts(post('x', '2026-12-01', { series: undefined }), posts)).toEqual([]);
  });
});

describe('Curiosity Project overview list (built site)', () => {
  const dist = join(process.cwd(), 'dist');
  const page = join(dist, 'posts/curiosity-project/index.html');

  // Read the posts themselves, so a new post in the series never needs a test edit.
  const postsDir = join(process.cwd(), 'src/content/posts');
  const series = readdirSync(postsDir)
    .map((f) => {
      const fm = readFileSync(join(postsDir, f), 'utf-8').match(/^---\n([\s\S]*?)\n---/)![1];
      const get = (k: string) => fm.match(new RegExp(`^${k}:\\s*"?([^"\\n]*)"?`, 'm'))?.[1];
      return {
        slug: get('slug')!,
        series: get('series'),
        date: new Date(get('date')!).getTime(),
        listed: get('draft') !== 'true' && get('listed') !== 'false',
      };
    })
    .filter((p) => p.series === 'Curiosity Project' && p.listed)
    .sort((a, b) => a.date - b.date)
    .map((p) => p.slug);

  it('lists every Curiosity Project post, oldest first, in both languages', () => {
    expect(existsSync(page)).toBe(true);
    const html = readFileSync(page, 'utf-8');
    for (const lang of ['en', 'zh']) {
      const block = html.match(new RegExp(`<nav[^>]*class="series-list lang-${lang}"[\\s\\S]*?</nav>`))?.[0];
      expect(block, `${lang} list`).toBeTruthy();
      const items = [...block!.matchAll(/<li[^>]*data-slug="([^"]+)"/g)].map((m) => m[1]);
      expect(items).toEqual(series);
      // The overview itself is named but not linked.
      expect(block).not.toContain('href="/posts/curiosity-project"');
      for (const slug of series.filter((s) => s !== 'curiosity-project')) {
        expect(block).toContain(`href="/posts/${slug}"`);
      }
    }
  });

  it('no same-day ties left in the series, so the order is certain', () => {
    const dates = series.map((slug) => {
      const f = readdirSync(postsDir).find((name) =>
        readFileSync(join(postsDir, name), 'utf-8').includes(`\nslug: ${slug}\n`)
      )!;
      return readFileSync(join(postsDir, f), 'utf-8').match(/^date:\s*(.+)$/m)![1];
    });
    expect(new Set(dates).size).toBe(dates.length);
  });
});
