import { getCollection } from 'astro:content';
import { SITE_DESCRIPTION, canonicalUrl, makeDescription } from '../utils/seo';
import { resolvePostTitles } from '../utils/postLang';
import { selectListedPosts } from '../utils/selectPosts';

// RSS 2.0 feed of listed posts, so readers and aggregators can follow the site.
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET() {
  const posts = selectListedPosts(await getCollection('posts'));

  const items = posts
    .map((p) => {
      const titles = resolvePostTitles(p.data);
      const title = titles.titleEn ?? p.data.title;
      const url = canonicalUrl(`/posts/${p.data.slug}`);
      const categories = p.data.tags.map((t) => `      <category>${esc(t)}</category>`).join('\n');
      return `    <item>
      <title>${esc(title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${p.data.date.toUTCString()}</pubDate>
      <description>${esc(makeDescription(p.body ?? '', title))}</description>
${categories}
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Stay Curious — Yachen Li</title>
    <link>${canonicalUrl('/')}</link>
    <description>${esc(SITE_DESCRIPTION)}</description>
    <language>en</language>
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
