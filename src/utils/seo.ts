// Search and AI-assistant metadata: who wrote this site, where else they publish,
// and a short description for each page taken from the page's own text.

export const SITE_URL = 'https://navi-liart-nine.vercel.app';
export const PERSON_ID = `${SITE_URL}/#person`;

export const SITE_DESCRIPTION =
  'Yachen Li writes about learning AI and building from 0 to 1: finding first users, growth, marketing, and sales.';

export const AUTHOR = {
  name: 'Yachen Li',
  // Interests in Yachen's own terms. No job title or claimed expertise.
  description: 'Writes about learning AI and building from 0 to 1. Always curious.',
  // Profiles that belong to the same person. Strip share-link tracking params.
  sameAs: [
    'https://github.com/echore',
    'https://www.xiaohongshu.com/user/profile/6a5e3061000000000f03b800',
  ],
};

export const personNode = {
  '@type': 'Person',
  '@id': PERSON_ID,
  name: AUTHOR.name,
  url: `${SITE_URL}/`,
  description: AUTHOR.description,
  sameAs: AUTHOR.sameAs,
};

/** Absolute URL for a path, without a trailing slash (except the home page). */
export function canonicalUrl(pathname: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
  return `${SITE_URL}${path}`;
}

const MAX_LEN = 160;
const MIN_LEN = 20;

function decode(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function clean(fragment: string): string {
  return decode(fragment.replace(/<[^>]+>/g, ' '))
    .replace(/\*\*|__|`/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(text: string): string {
  if (text.length <= MAX_LEN) return text;
  const cut = text.slice(0, MAX_LEN - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > MAX_LEN * 0.6 ? cut.slice(0, space) : cut).trim()}…`;
}

/** The English half of a bilingual body, or the whole body. */
function primarySection(body: string): string {
  const en = body.indexOf('<div class="lang-en">');
  if (en === -1) return body;
  const zh = body.indexOf('<div class="lang-zh">', en);
  return zh === -1 ? body.slice(en) : body.slice(en, zh);
}

function candidates(section: string): string[] {
  const out: string[] = [];
  // 1. A subtitle the post already has (AI infra notes)
  const meta = section.match(/<div class="meta">([\s\S]*?)<\/div>/);
  if (meta) out.push(clean(meta[1]));
  // 2. HTML paragraphs, skipping the AI-authorship disclaimer and side notes
  for (const m of section.matchAll(/<p(?:\s+class="([^"]*)")?[^>]*>([\s\S]*?)<\/p>/g)) {
    if (m[1] && /authorship-note|note/.test(m[1])) continue;
    out.push(clean(m[2]));
  }
  // 3. Plain markdown lines that are not headings, rules, or markup
  for (const line of section.split('\n')) {
    const t = line.trim();
    if (!t || /^(#|---|<|!\[|\||>)/.test(t)) continue;
    out.push(clean(t));
  }
  return out;
}

/** A short description of a post, taken from its own opening text. */
export function makeDescription(body: string, title: string): string {
  const pick = candidates(primarySection(body)).find((c) => c.length >= MIN_LEN);
  return pick ? truncate(pick) : title;
}
