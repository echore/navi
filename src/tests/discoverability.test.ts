// Needs `npm run build` first, like build.test.ts.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

const dist = join(process.cwd(), 'dist');
const read = (p: string) => readFileSync(join(dist, p), 'utf-8');
const NOINDEX = '<meta name="robots" content="noindex">';

describe('unlisted posts stay reachable but out of search', () => {
  it('an unlisted post still builds, with noindex', () => {
    const html = read('posts/i-avoided-claude-code-for-months-because-of-one-word/index.html');
    expect(html).toContain(NOINDEX);
  });

  it('listed posts and the home page have no noindex', () => {
    expect(read('posts/ai-infra-overview/index.html')).not.toContain(NOINDEX);
    expect(read('index.html')).not.toContain(NOINDEX);
  });
});

describe('author description', () => {
  it('the Person node says what Yachen writes about', () => {
    const html = read('index.html');
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
    const person = ld['@graph'].find((n: { '@type': string }) => n['@type'] === 'Person');
    expect(person.description).toMatch(/learning AI/);
    expect(person.description).toMatch(/0 to 1/);
  });
});

describe('RSS feed', () => {
  const rss = read('rss.xml');

  it('lists every listed post and no unlisted or draft post', () => {
    expect(rss).toContain('<link>https://navi-liart-nine.vercel.app/posts/ai-infra-overview</link>');
    expect(rss).not.toContain('i-avoided-claude-code-for-months-because-of-one-word');
    expect(rss).not.toContain('to-be-confirmed');
  });

  it('is valid-looking RSS 2.0 with a title, description and date per item', () => {
    expect(rss).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\s*<rss version="2.0"/);
    const item = rss.match(/<item>[\s\S]*?<\/item>/)![0];
    expect(item).toMatch(/<title>.+<\/title>/);
    expect(item).toMatch(/<description>.+<\/description>/);
    expect(item).toMatch(/<pubDate>\w{3}, \d{2} \w{3} \d{4}/);
  });

  it('is advertised in every page head', () => {
    expect(read('index.html')).toContain('<link rel="alternate" type="application/rss+xml"');
  });
});
