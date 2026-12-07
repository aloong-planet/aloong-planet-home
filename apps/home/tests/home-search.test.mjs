import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {test} from 'node:test';
import {JSDOM} from 'jsdom';
import {readBuilt, realSite} from './helpers/built-site.mjs';

const origin = 'https://aloongplanet.com';

test('the sitemap lists exactly the published content pages at their canonical URLs', async () => {
  const posts = (await readdir(join(await realSite(), 'blog'))).filter(file => file.endsWith('.html'));
  assert.ok(posts.length > 0);
  const paths = ['/', '/en/', '/blog', '/en/blog', ...posts.map(file => `/blog/${file.slice(0, -5)}`)];
  const xml = new JSDOM(await readBuilt('sitemap.xml'), {contentType: 'application/xml'});
  const root = xml.window.document.documentElement;
  assert.equal(root.localName, 'urlset');
  assert.equal(root.namespaceURI, 'http://www.sitemaps.org/schemas/sitemap/0.9');
  const locations = Array.from(root.children, entry => {
    assert.equal(entry.localName, 'url');
    assert.equal(entry.namespaceURI, root.namespaceURI);
    assert.equal(entry.children.length, 1);
    const loc = entry.firstElementChild;
    assert.equal(loc.localName, 'loc');
    assert.equal(loc.namespaceURI, root.namespaceURI);
    return loc.textContent;
  });
  assert.deepEqual(locations.sort(), paths.map(path => origin + path).sort());
});

test('robots.txt advertises the production sitemap', async () => {
  const directives = (await readBuilt('robots.txt')).split(/[\r\n]+/).map(line => line.split('#')[0].trim()).filter(Boolean);
  assert.deepEqual(directives, ['Sitemap: https://aloongplanet.com/sitemap.xml']);
});

for (const [file, path, intro] of [
  ['blog.html', '/blog', '关于技术、作品，以及创造的过程。把值得留下的想法，慢慢写下来。'],
  ['en/blog.html', '/en/blog', 'On technology, my work, and the process of making things. Writing down, slowly, the ideas worth keeping.'],
]) {
  test(`${path} declares its own canonical address and localized description`, async () => {
    const {head} = new JSDOM(await readBuilt(file)).window.document;
    assert.deepEqual(Array.from(head.querySelectorAll('link[rel="canonical"]'), link => link.getAttribute('href')), [origin + path]);
    assert.deepEqual(Array.from(head.querySelectorAll('meta[name="description"]'), meta => meta.content), [intro]);
  });
}
