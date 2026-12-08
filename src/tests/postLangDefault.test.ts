import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { POST_LANG_PICK_SCRIPT, POST_LANG_STORAGE_KEY } from '../utils/postLang';

interface Visitor {
  /** What an earlier visit saved, if anything. */
  stored?: string | null;
  /** Browser language list, most preferred first. */
  languages?: string[];
  language?: string;
  /** Storage blocked, as in some private windows. */
  storageThrows?: boolean;
}

/** Run the exact script the post page ships, against a fake browser. */
function pickFor(visitor: Visitor) {
  const article = { lang: undefined as string | undefined, setAttribute(_: string, v: string) { this.lang = v; } };
  const fakeDocument = { currentScript: { parentElement: article }, documentElement: { lang: 'en' } };
  const fakeStorage = {
    getItem(key: string) {
      if (visitor.storageThrows) throw new Error('blocked');
      return key === POST_LANG_STORAGE_KEY ? visitor.stored ?? null : null;
    },
  };
  const fakeNavigator = { languages: visitor.languages ?? [], language: visitor.language ?? '' };
  new Function('document', 'localStorage', 'navigator', POST_LANG_PICK_SCRIPT)(
    fakeDocument,
    fakeStorage,
    fakeNavigator
  );
  return { article: article.lang, page: fakeDocument.documentElement.lang };
}

describe('post language on first visit', () => {
  it('shows Chinese to a Chinese browser', () => {
    expect(pickFor({ languages: ['zh-CN', 'en'] })).toEqual({ article: 'zh', page: 'zh' });
    expect(pickFor({ languages: ['zh-TW'] }).article).toBe('zh');
    expect(pickFor({ language: 'zh' }).article).toBe('zh');
  });

  it('shows English to an English browser', () => {
    expect(pickFor({ languages: ['en-US', 'zh-CN'] })).toEqual({ article: 'en', page: 'en' });
  });

  it('uses the first of English or Chinese in the browser list', () => {
    expect(pickFor({ languages: ['ja-JP', 'zh-CN', 'en'] }).article).toBe('zh');
    expect(pickFor({ languages: ['de-DE', 'en-GB'] }).article).toBe('en');
  });

  it('falls back to English for any other language', () => {
    expect(pickFor({ languages: ['fr-FR'] }).article).toBe('en');
    expect(pickFor({}).article).toBe('en');
  });
});

describe('post language after the visitor chose one', () => {
  it('keeps the saved choice over the browser language', () => {
    expect(pickFor({ stored: 'en', languages: ['zh-CN'] }).article).toBe('en');
    expect(pickFor({ stored: 'zh', languages: ['en-US'] }).article).toBe('zh');
  });

  it('ignores a saved value that is not a language', () => {
    expect(pickFor({ stored: 'xx', languages: ['zh-CN'] }).article).toBe('zh');
  });

  it('still works when storage is blocked', () => {
    expect(pickFor({ storageThrows: true, languages: ['zh-CN'] }).article).toBe('zh');
  });
});

describe('built post pages', () => {
  const dist = join(process.cwd(), 'dist');
  const page = (slug: string) => readFileSync(join(dist, `posts/${slug}/index.html`), 'utf-8');

  it('picks the language before the post text is drawn', () => {
    expect(existsSync(join(dist, 'posts/opportunity-infrastructure/index.html'))).toBe(true);
    const html = page('opportunity-infrastructure');
    const articleOpen = html.search(/<article[^>]*id="post-article"/);
    const pick = html.indexOf(POST_LANG_PICK_SCRIPT);
    const title = html.indexOf('id="post-title"');
    expect(pick).toBeGreaterThan(articleOpen);
    expect(pick).toBeLessThan(title);
  });

  it('saves the choice when the visitor switches', () => {
    const html = page('opportunity-infrastructure');
    expect(html).toContain(`localStorage.setItem('${POST_LANG_STORAGE_KEY}'`);
  });

  it('leaves single-language posts alone', () => {
    expect(page('inner-scorecard')).not.toContain(POST_LANG_PICK_SCRIPT);
  });
});
