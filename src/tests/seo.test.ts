import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { makeDescription, canonicalUrl, SITE_URL } from '../utils/seo';

const dist = join(process.cwd(), 'dist');
const read = (p: string) => readFileSync(join(dist, p), 'utf-8');

function jsonLd(html: string): any[] {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  return blocks.flatMap((m) => {
    const data = JSON.parse(m[1]);
    return data['@graph'] ?? [data];
  });
}

describe('makeDescription', () => {
  it('uses the English subtitle (.meta) of a bilingual infra note', () => {
    const body = `<div class="lang-en"><div class="infra-note">
<p class="authorship-note">This article was summarized and organized by AI based on my original learning notes.</p>
<div class="series">AI Infra Learning Notes · 01 / 05</div>
<div class="meta">From prefill and decode to the KV cache, and prefix reuse across requests</div>
</div></div><div class="lang-zh"><div class="meta">中文副标题</div></div>`;
    expect(makeDescription(body, 'Title')).toBe(
      'From prefill and decode to the KV cache, and prefix reuse across requests'
    );
  });

  it('uses the first English paragraph, decoding entities', () => {
    const body = `<div class="lang-en"><p>You&#39;ve probably done this before: you save a video.</p></div><div class="lang-zh"><p>中文</p></div>`;
    expect(makeDescription(body, 'Title')).toBe("You've probably done this before: you save a video.");
  });

  it('skips the AI authorship note and headings', () => {
    const body = `<div class="lang-en"><p class="authorship-note">This article was summarized and organized by AI based on my original learning notes.</p>
<h2><span class="num">01</span> Why</h2><p>Traditional machine learning often starts from one clear task.</p></div>`;
    expect(makeDescription(body, 'Title')).toBe('Traditional machine learning often starts from one clear task.');
  });

  it('reads plain markdown, skipping headings and stripping bold', () => {
    const body = `\n## Why Inner Scorecard?\nThis post may seem **unrelated**, but it means a lot to me.\n`;
    expect(makeDescription(body, 'Title')).toBe('This post may seem unrelated, but it means a lot to me.');
  });

  it('truncates long text to at most 160 characters with an ellipsis', () => {
    const long = 'word '.repeat(80).trim();
    const out = makeDescription(`<p>${long}</p>`, 'Title');
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith('…')).toBe(true);
  });

  it('falls back to the title when there is no usable text', () => {
    expect(makeDescription('<div class="lang-en"><p>to </p><p>&nbsp;</p></div>', 'AI Toolkit')).toBe('AI Toolkit');
  });
});

describe('canonicalUrl', () => {
  it('drops the trailing slash except on the home page', () => {
    expect(canonicalUrl('/posts/inner-scorecard/')).toBe(`${SITE_URL}/posts/inner-scorecard`);
    expect(canonicalUrl('/')).toBe(`${SITE_URL}/`);
  });
});

describe('crawl files (needs a build first)', () => {
  it('robots.txt allows crawling and points to the sitemap', () => {
    const robots = read('robots.txt');
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });

  it('sitemap lists home, /posts and listed posts with full URLs', () => {
    const xml = read('sitemap.xml');
    expect(xml).toContain(`<loc>${SITE_URL}/</loc>`);
    expect(xml).toContain(`<loc>${SITE_URL}/posts</loc>`);
    expect(xml).toContain(`<loc>${SITE_URL}/posts/what-we-mean-by-ab-testing</loc>`);
    expect(xml).toMatch(/<lastmod>2026-08-11<\/lastmod>/);
  });

  it('sitemap leaves out unlisted and draft posts', () => {
    const xml = read('sitemap.xml');
    expect(xml).not.toContain('/posts/dont-start-with-ai-tutorials');
    expect(xml).not.toContain('/posts/to-be-confirmed');
  });
});

describe('authorship metadata (needs a build first)', () => {
  const postPath = 'posts/what-we-mean-by-ab-testing/index.html';

  it('post page names the author and has a canonical URL', () => {
    const html = read(postPath);
    expect(html).toContain('<meta name="author" content="Yachen Li">');
    expect(html).toContain(`<link rel="canonical" href="${SITE_URL}/posts/what-we-mean-by-ab-testing">`);
    expect(html).toContain(`<meta property="og:url" content="${SITE_URL}/posts/what-we-mean-by-ab-testing">`);
    expect(html).toContain('<meta property="og:type" content="article">');
    expect(html).toContain('<meta property="article:published_time" content="2026-08-11');
  });

  it('post description comes from the text, not the title', () => {
    const html = read(postPath);
    const desc = html.match(/<meta name="description" content="([^"]*)">/)![1];
    expect(desc).not.toBe('What Are We Actually Talking About When We Say A/B Testing?');
    expect(desc).toContain('Zhang Yiming');
  });

  it('post page has BlogPosting JSON-LD written by Yachen Li', () => {
    const nodes = jsonLd(read(postPath));
    const post = nodes.find((n) => n['@type'] === 'BlogPosting');
    expect(post).toBeTruthy();
    expect(post.url).toBe(`${SITE_URL}/posts/what-we-mean-by-ab-testing`);
    expect(post.datePublished).toMatch(/^2026-08-11/);
    expect(post.author['@id']).toBe(`${SITE_URL}/#person`);
  });

  it('every page has a Person node linking GitHub and Xiaohongshu', () => {
    for (const p of ['index.html', postPath]) {
      const person = jsonLd(read(p)).find((n) => n['@type'] === 'Person');
      expect(person.name).toBe('Yachen Li');
      expect(person['@id']).toBe(`${SITE_URL}/#person`);
      expect(person.sameAs).toContain('https://github.com/echore');
      expect(person.sameAs).toContain(
        'https://www.xiaohongshu.com/user/profile/6a5e3061000000000f03b800'
      );
      // Share-link tracking tokens must never be published
      expect(JSON.stringify(person)).not.toContain('xsec_token');
    }
  });

  it('home page describes the two themes, not the old AI-for-beginners pitch', () => {
    const html = read('index.html');
    expect(html).toContain('learning AI and building from 0 to 1');
    expect(html).not.toMatch(/non-tech|no coding needed|技术小白/i);
    expect(existsSync(join(dist, 'index.html'))).toBe(true);
  });
});

describe('IndexNow key (needs a build first)', () => {
  it('the published key file matches the key the submit script sends', () => {
    const script = readFileSync(join(process.cwd(), 'scripts/indexnow.ts'), 'utf-8');
    const key = script.match(/INDEXNOW_KEY = '([0-9a-f]{32})'/)![1];
    expect(read(`${key}.txt`).trim()).toBe(key);
  });
});

describe('Google Search Console (needs a build first)', () => {
  it('home page keeps the ownership tag', () => {
    expect(read('index.html')).toContain(
      '<meta name="google-site-verification" content="3t4mO4m9HEM-8mFGcU1LSY-0dArbBaugNFWDAmOuZEE">'
    );
  });
});
