export interface ListablePost {
  data: {
    date: Date;
    draft?: boolean;
    listed?: boolean;
    featured?: boolean;
    pinned?: boolean;
  };
}

/** Published posts that appear in lists, newest first. */
export function selectListedPosts<T extends ListablePost>(posts: T[]): T[] {
  return posts
    .filter((post) => !post.data.draft && post.data.listed !== false)
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** Pinned posts stay first. Everything else keeps newest-first order. */
export function withPinnedFirst<T extends ListablePost>(posts: T[]): T[] {
  const pinned = posts.filter((post) => post.data.pinned);
  const rest = posts.filter((post) => !post.data.pinned);
  return [...pinned, ...rest];
}

/** Homepage grid: pinned posts first, then the newest, capped at nine. */
export function selectHomepagePosts<T extends ListablePost>(posts: T[], limit = 9): T[] {
  return withPinnedFirst(selectListedPosts(posts)).slice(0, limit);
}

export interface RelatablePost extends ListablePost {
  data: ListablePost['data'] & { slug: string; tags: string[]; series?: string };
}

/**
 * "Related posts" under a post: same series first, then any shared tag,
 * newest first within each group. Only listed, published posts.
 */
export function selectRelatedPosts<T extends RelatablePost>(current: T, posts: T[], limit = 3): T[] {
  const others = selectListedPosts(posts).filter((p) => p.data.slug !== current.data.slug);
  const sameSeries = current.data.series
    ? others.filter((p) => p.data.series === current.data.series)
    : [];
  const sharesTag = others.filter(
    (p) => !sameSeries.includes(p) && p.data.tags.some((t) => current.data.tags.includes(t))
  );
  return [...sameSeries, ...sharesTag].slice(0, limit);
}

/**
 * Every listed, published post in `current`'s series, the current post included,
 * oldest first. Same-day posts keep publish order through the time in `date`.
 */
export function selectSeriesPosts<T extends RelatablePost>(current: T, posts: T[]): T[] {
  if (!current.data.series) return [];
  return selectListedPosts(posts)
    .filter((p) => p.data.series === current.data.series)
    .sort((a, b) => a.data.date.valueOf() - b.data.date.valueOf());
}
