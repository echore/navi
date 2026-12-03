// Tell Bing (and other IndexNow engines) which pages exist or changed.
// No account needed: ownership is proven by the key file in public/.
// Run after a deploy is live:  npx tsx scripts/indexnow.ts
import { SITE_URL } from '../src/utils/seo';

export const INDEXNOW_KEY = '28adcdad4b3a6c35ba41af968d6dbd82';

async function main() {
  const sitemap = await (await fetch(`${SITE_URL}/sitemap.xml`)).text();
  const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (urlList.length === 0) throw new Error('No URLs in the live sitemap; is the deploy live?');

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: new URL(SITE_URL).host,
      key: INDEXNOW_KEY,
      keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
      urlList,
    }),
  });
  console.log(`IndexNow: ${res.status} ${res.statusText} for ${urlList.length} URLs`);
  if (res.status >= 300) console.log(await res.text());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
