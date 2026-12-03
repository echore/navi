import { getCollection } from 'astro:content';
import { canonicalUrl } from '../utils/seo';

// Only pages the site itself lists: drafts and unlisted posts stay out.
export async function GET() {
  const posts = await getCollection('posts', ({ data }) => !data.draft && data.listed);
  posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

  const entries: { loc: string; lastmod?: Date }[] = [
    { loc: canonicalUrl('/'), lastmod: posts[0]?.data.date },
    { loc: canonicalUrl('/posts'), lastmod: posts[0]?.data.date },
    { loc: canonicalUrl('/about') },
    ...posts.map((p) => ({ loc: canonicalUrl(`/posts/${p.data.slug}`), lastmod: p.data.date })),
  ];

  const urls = entries
    .map(
      ({ loc, lastmod }) =>
        `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
