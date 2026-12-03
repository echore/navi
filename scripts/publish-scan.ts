// List notes ticked 发布 in Personal Output and what /publish should do with each.
//   npx tsx scripts/publish-scan.ts            -> JSON on stdout
// PUBLISH_SOURCE_DIR overrides the folder (used for dry runs).
import { readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { classifyNotes, isMarkedForPublish, parseNote, type SitePost } from '../src/utils/publishScan';

export const DEFAULT_SOURCE_DIR = join(homedir(), 'Documents/creation-flywheel/内容/Personal Output');
const sourceDir = process.env.PUBLISH_SOURCE_DIR ?? DEFAULT_SOURCE_DIR;
const postsDir = join(process.cwd(), 'src/content/posts');

const field = (fm: string, key: string) =>
  fm.match(new RegExp(`^${key}:\\s*"?([^"\\n]*)"?\\s*$`, 'm'))?.[1] || undefined;

const posts: SitePost[] = readdirSync(postsDir)
  .filter((f) => f.endsWith('.md'))
  .map((f) => {
    const fm = readFileSync(join(postsDir, f), 'utf-8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
    return { slug: field(fm, 'slug') ?? f.replace(/\.md$/, ''), source: field(fm, 'source'), sourceHash: field(fm, 'sourceHash') };
  });

const notes = readdirSync(sourceDir)
  .filter((f) => f.endsWith('.md'))
  .map((file) => ({ file, ...parseNote(readFileSync(join(sourceDir, file), 'utf-8')) }))
  .filter((n) => isMarkedForPublish(n.props));

const results = classifyNotes(notes, posts);
console.log(JSON.stringify({ sourceDir, marked: results.length, results }, null, 2));
