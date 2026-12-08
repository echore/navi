import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'zod';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    // Language the post was written in. Lists keep `title` (the original).
    // Post pages that contain both .lang-en and .lang-zh default to English.
    lang: z.enum(['en', 'zh']),
    titleEn: z.string().optional(),
    titleZh: z.string().optional(),
    tags: z.array(z.string()),
    date: z.coerce.date(),
    readTime: z.number(),
    slug: z.string(),
    // Short series hint shown after the title, e.g. "AI Infra Track Technology"
    series: z.string().optional(),
    // Series overview: list every post in this series, oldest first, at the end of the post.
    seriesIndex: z.boolean().default(false),
    draft: z.boolean().default(false),
    featured: z.boolean().default(false),
    // Always shown first on the homepage and the posts list.
    pinned: z.boolean().default(false),
    // Full-width page, used by the AI infra overview.
    wide: z.boolean().default(false),
    // false = hidden from home and /posts, but the post URL still works
    listed: z.boolean().default(true),
    // File name in creation-flywheel/内容/Personal Output this post comes from.
    source: z.string().optional(),
    // Fingerprint of that note when /publish last wrote this post. No hash = edited
    // by hand, so /publish never overwrites it. See src/utils/publishScan.ts.
    sourceHash: z.string().optional(),
  }),
});

export const collections = { posts };
