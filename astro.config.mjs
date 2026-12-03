// @ts-check
import { defineConfig } from 'astro/config';
import rehypeRaw from 'rehype-raw';

export default defineConfig({
  site: 'https://navi-liart-nine.vercel.app',
  output: 'static',
  markdown: {
    rehypePlugins: [rehypeRaw],
  },
});
