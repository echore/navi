export interface PostTitleFields {
  title: string;
  lang: 'en' | 'zh';
  titleEn?: string;
  titleZh?: string;
}

/** The toolkit page is a link list and stays on its original language. */
export const LANG_TOGGLE_EXCLUDED_SLUG = 'toolkit';

export function shouldOfferLangToggle(slug: string, markdown: string): boolean {
  if (slug === LANG_TOGGLE_EXCLUDED_SLUG) return false;
  return markdown.includes('class="lang-en"') && markdown.includes('class="lang-zh"');
}

export function resolvePostTitles(data: PostTitleFields): { titleEn?: string; titleZh?: string } {
  return {
    titleEn: data.titleEn ?? (data.lang === 'en' ? data.title : undefined),
    titleZh: data.titleZh ?? (data.lang === 'zh' ? data.title : undefined),
  };
}

/** Where a visitor's EN / 中文 choice on a post is remembered. */
export const POST_LANG_STORAGE_KEY = 'post-lang';

/**
 * Runs inside the post <article> before its text, so the right language shows from
 * the first paint. Order: the visitor's saved choice, then the first English or
 * Chinese entry in the browser's language list, then English.
 */
export const POST_LANG_PICK_SCRIPT = `(function () {
  var article = document.currentScript && document.currentScript.parentElement;
  if (!article) return;
  var lang = null;
  try {
    var saved = localStorage.getItem('${POST_LANG_STORAGE_KEY}');
    if (saved === 'en' || saved === 'zh') lang = saved;
  } catch (e) {}
  if (!lang) {
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length && !lang; i++) {
      var code = String(list[i]).toLowerCase();
      if (code.indexOf('zh') === 0) lang = 'zh';
      else if (code.indexOf('en') === 0) lang = 'en';
    }
  }
  lang = lang || 'en';
  article.setAttribute('lang', lang);
  document.documentElement.lang = lang;
})();`;
