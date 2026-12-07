import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {test} from 'node:test';
import {readBuilt, realSite} from './helpers/built-site.mjs';

const origin = 'https://aloongplanet.com';

test('the sitemap lists exactly the published content pages at their canonical URLs', async () => {
  const posts = (await readdir(join(await realSite(), 'blog'))).filter(file => file.endsWith('.html'));
  assert.ok(posts.length > 0);
  const paths = ['/', '/en/', '/blog', '/en/blog', ...posts.map(file => `/blog/${file.slice(0, -5)}`)];
  const xml = await readBuilt('sitemap.xml');
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const entries = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<\/url>/g)];
  assert.equal(entries.length, [...xml.matchAll(/<url>/g)].length);
  assert.deepEqual(entries.map(match => match[1]).sort(), paths.map(path => origin + path).sort());
});

test('robots.txt advertises the production sitemap', async () => {
  assert.match(await readBuilt('robots.txt'), /^Sitemap: https:\/\/aloongplanet\.com\/sitemap\.xml$/m);
});

for (const [file, path, intro] of [
  ['blog.html', '/blog', '关于技术、作品，以及创造的过程。把值得留下的想法，慢慢写下来。'],
  ['en/blog.html', '/en/blog', 'On technology, my work, and the process of making things. Writing down, slowly, the ideas worth keeping.'],
]) {
  test(`${path} declares its own canonical address and localized description`, async () => {
    const head = (await readBuilt(file)).split('</head>')[0];
    assert.deepEqual([...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(match => match[1]), [origin + path]);
    assert.deepEqual([...head.matchAll(/<meta name="description" content="([^"]+)"/g)].map(match => match[1]), [intro]);
  });
}
