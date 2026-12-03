// Needs `npm run build` first, like build.test.ts.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

const dist = join(process.cwd(), 'dist');
const read = (p: string) => readFileSync(join(dist, p), 'utf-8');

describe('about page', () => {
  const html = read('about/index.html');

  it('says what the site is about, in both languages', () => {
    expect(html).toContain('Learning AI');
    expect(html).toContain('Building 0→1');
    expect(html).toContain('从 0 到 1');
  });

  it('is marked as an AboutPage for the site author', () => {
    expect(html).toMatch(/"@type":"AboutPage"[^]*"mainEntity":\{"@id":"https:\/\/navi-liart-nine\.vercel\.app\/#person"\}/);
  });

  it('shares no contact details', () => {
    expect(html).not.toMatch(/mailto:|@gmail|@outlook|wechat|微信/i);
  });

  it('is linked from the nav and listed in the sitemap', () => {
    expect(read('index.html')).toContain('href="/about"');
    expect(read('sitemap.xml')).toContain('<loc>https://navi-liart-nine.vercel.app/about</loc>');
  });
});
