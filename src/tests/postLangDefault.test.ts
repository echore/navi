import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  POST_LANG_ARTICLE_SCRIPT,
  POST_LANG_PICK_SCRIPT,
  POST_LANG_STORAGE_KEY,
  listTitles,
} from '../utils/postLang';

interface Visitor {
  /** What an earlier visit saved, if anything. */
  stored?: string | null;
  /** Browser language list, most preferred first. */
  languages?: string[];
  language?: string;
  /** Storage blocked, as in some private windows. */
  storageThrows?: boolean;
}

function fakeRoot(attrs: Record<string, string> = {}) {
  return {
    lang: 'en',
    attrs,
    getAttribute(k: string) { return this.attrs[k] ?? null; },
    setAttribute(k: string, v: string) { this.attrs[k] = v; },
  };
}

/** Run the exact head script every page ships, against a fake browser. */
function pickFor(visitor: Visitor) {
  const root = fakeRoot();
  const fakeStorage = {
    getItem(key: string) {
      if (visitor.storageThrows) throw new Error('blocked');
      return key === POST_LANG_STORAGE_KEY ? visitor.stored ?? null : null;
    },
  };
  const fakeNavigator = { languages: visitor.languages ?? [], language: visitor.language ?? '' };
  new Function('document', 'localStorage', 'navigator', POST_LANG_PICK_SCRIPT)(
    { documentElement: root },
    fakeStorage,
    fakeNavigator
  );
  return root.attrs['data-post-lang'];
}

describe('post language on first visit', () => {
  it('picks Chinese for a Chinese browser', () => {
    expect(pickFor({ languages: ['zh-CN', 'en'] })).toBe('zh');
    expect(pickFor({ languages: ['zh-TW'] })).toBe('zh');
    expect(pickFor({ language: 'zh' })).toBe('zh');
  });

  it('picks English for an English browser', () => {
    expect(pickFor({ languages: ['en-US', 'zh-CN'] })).toBe('en');
  });

  it('uses the first of English or Chinese in the browser list', () => {
    expect(pickFor({ languages: ['ja-JP', 'zh-CN', 'en'] })).toBe('zh');
    expect(pickFor({ languages: ['de-DE', 'en-GB'] })).toBe('en');
  });

  it('falls back to English for any other language', () => {
    expect(pickFor({ languages: ['fr-FR'] })).toBe('en');
    expect(pickFor({})).toBe('en');
  });
});

describe('post language after the visitor chose one', () => {
  it('keeps the saved choice over the browser language', () => {
    expect(pickFor({ stored: 'en', languages: ['zh-CN'] })).toBe('en');
    expect(pickFor({ stored: 'zh', languages: ['en-US'] })).toBe('zh');
  });

  it('ignores a saved value that is not a language', () => {
    expect(pickFor({ stored: 'xx', languages: ['zh-CN'] })).toBe('zh');
  });

  it('still works when storage is blocked', () => {
    expect(pickFor({ storageThrows: true, languages: ['zh-CN'] })).toBe('zh');
  });
});

describe('post article language', () => {
  function articleFor(picked?: string) {
    const root = fakeRoot(picked ? { 'data-post-lang': picked } : {});
    const article = fakeRoot();
    new Function('document', POST_LANG_ARTICLE_SCRIPT)({
      documentElement: root,
      currentScript: { parentElement: article },
    });
    return { article: article.attrs.lang, page: root.lang };
  }

  it('shows the article in the picked language', () => {
    expect(articleFor('zh')).toEqual({ article: 'zh', page: 'zh' });
    expect(articleFor('en')).toEqual({ article: 'en', page: 'en' });
  });

  it('defaults to English if nothing was picked', () => {
    expect(articleFor()).toEqual({ article: 'en', page: 'en' });
  });
});

describe('listTitles', () => {
  const both = '<div class="lang-en"><p>Hi</p></div><div class="lang-zh"><p>你好</p></div>';

  it('gives both titles for a bilingual post', () => {
    expect(listTitles('a', { title: 'Hello', lang: 'en', titleZh: '你好' }, both)).toEqual({
      titleEn: 'Hello',
      titleZh: '你好',
    });
    expect(listTitles('b', { title: '你好', lang: 'zh', titleEn: 'Hello' }, both)).toEqual({
      titleEn: 'Hello',
      titleZh: '你好',
    });
  });

  it('gives nothing for a single-language post or a missing translation', () => {
    expect(listTitles('a', { title: 'Hello', lang: 'en' }, '<p>Hi</p>')).toBeNull();
    expect(listTitles('a', { title: 'Hello', lang: 'en' }, both)).toBeNull();
    expect(listTitles('toolkit', { title: '工具', lang: 'zh', titleEn: 'Tools' }, both)).toBeNull();
  });
});

describe('built pages', () => {
  const dist = join(process.cwd(), 'dist');
  const read = (path: string) => readFileSync(join(dist, path), 'utf-8');

  it('picks the language in the head of every page', () => {
    for (const path of ['index.html', 'posts/index.html', 'posts/opportunity-infrastructure/index.html']) {
      expect(existsSync(join(dist, path))).toBe(true);
      const html = read(path);
      const pick = html.indexOf(POST_LANG_PICK_SCRIPT);
      expect(pick).toBeGreaterThan(-1);
      expect(pick).toBeLessThan(html.indexOf('</head>'));
    }
  });

  it('sets the article language before the post text is drawn', () => {
    const html = read('posts/opportunity-infrastructure/index.html');
    const articleOpen = html.search(/<article[^>]*id="post-article"/);
    const script = html.indexOf(POST_LANG_ARTICLE_SCRIPT);
    expect(script).toBeGreaterThan(articleOpen);
    expect(script).toBeLessThan(html.indexOf('id="post-title"'));
  });

  it('saves the choice when the visitor switches', () => {
    const html = read('posts/opportunity-infrastructure/index.html');
    expect(html).toContain(`localStorage.setItem('${POST_LANG_STORAGE_KEY}'`);
    expect(html).toContain("setAttribute('data-post-lang'");
  });

  it('leaves single-language posts alone', () => {
    expect(read('posts/inner-scorecard/index.html')).not.toContain(POST_LANG_ARTICLE_SCRIPT);
  });

  /** The markup of one post's entry in a list page. */
  function entry(html: string, slug: string) {
    const start = html.indexOf(`href="/posts/${slug}"`);
    expect(start).toBeGreaterThan(-1);
    return html.slice(start, html.indexOf('</a>', start));
  }

  it('carries both titles for bilingual posts on the home page and post list', () => {
    // /posts lists every post; home shows only nine, so check the pinned overview there.
    const row = entry(read('posts/index.html'), 'opportunity-infrastructure');
    expect(row).toMatch(/class="title-en"[^>]*>Opportunity Infrastructure/);
    expect(row).toMatch(/class="title-zh"[^>]*>机会基础设施/);
    for (const path of ['index.html', 'posts/index.html']) {
      const curiosity = entry(read(path), 'curiosity-project');
      expect(curiosity).toMatch(/class="title-en"[^>]*>The Curiosity Project/);
      expect(curiosity).toMatch(/class="title-zh"[^>]*>好奇心计划/);
    }
  });

  /** The opening tag of one post's entry in a list page. */
  function openTag(html: string, slug: string) {
    const at = html.indexOf(`href="/posts/${slug}"`);
    expect(at).toBeGreaterThan(-1);
    return html.slice(html.lastIndexOf('<', at), html.indexOf('>', at) + 1);
  }

  it('marks single-language posts so the other language can hide them', () => {
    for (const path of ['index.html', 'posts/index.html']) {
      const html = read(path);
      for (const slug of ['opportunity-infrastructure', 'curiosity-project']) {
        if (html.includes(`href="/posts/${slug}"`)) expect(openTag(html, slug)).not.toMatch(/only-(en|zh)/);
      }
    }
    const list = read('posts/index.html');
    expect(openTag(list, 'inner-scorecard')).toContain('only-en');
    expect(openTag(list, 'study-abroad-agencies-are-not-good-business')).toContain('only-en');
    expect(openTag(list, 'toolkit')).toContain('only-zh');
  });

  it('hides them in the other language', () => {
    const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf-8');
    expect(css).toMatch(/html\[data-post-lang='zh'\] \.only-en,\s*html\[data-post-lang='en'\] \.only-zh \{ display: none !important; \}/);
  });

  it('keeps one title for single-language posts', () => {
    const row = entry(read('posts/index.html'), 'inner-scorecard');
    expect(row).not.toContain('title-zh');
    expect(row).toContain('Why an Inner Scorecard Matters');
  });
});
