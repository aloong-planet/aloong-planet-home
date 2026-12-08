import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {test} from 'node:test';
import {JSDOM} from 'jsdom';
import {readBuilt, realSite} from './helpers/built-site.mjs';
import {pngHeader} from './helpers/png.mjs';

const origin = 'https://aloongplanet.com';
/** Every page of the real built site, by its path under it: the .html files found on disk, so a page the build starts to write is read too. */
const builtPages = async () => {
  const pages = (await readdir(await realSite(), {recursive: true})).filter(file => file.endsWith('.html')).sort();
  for (const kind of ['index.html', 'en/index.html', 'blog.html', 'en/blog.html', '404.html', 'en/404.html']) assert.ok(pages.includes(kind), `the build has no ${kind}`);
  assert.ok(pages.some(page => page.startsWith('blog/')), 'the build has no post page');
  return pages;
};
const headOf = async file => new JSDOM(await readBuilt(file)).window.document.head;
/** The structured data a page declares anywhere in it, each block parsed; a block outside the head fails the case that reads it. */
const structuredData = async file => {
  const {document} = new JSDOM(await readBuilt(file)).window;
  const blocks = [...document.querySelectorAll('script[type="application/ld+json"]')];
  assert.deepEqual(blocks.filter(block => block.parentNode !== document.head).map(block => block.textContent), [], `${file} declares structured data outside its head`);
  return blocks.map(block => JSON.parse(block.textContent));
};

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

test('the homepage at the root names the site as a WebSite, and no other page declares one (home-search::REQ-003)', async () => {
  assert.deepEqual(await structuredData('index.html'), [{'@context': 'https://schema.org', '@type': 'WebSite', name: 'Aloong Planet', url: 'https://aloongplanet.com/'}]);
  // What a post declares instead (home-search::REQ-004); its properties are read on a post of the test's own in blog.test.mjs.
  const expected = file => file === 'index.html' ? ['WebSite'] : file.startsWith('blog/') ? ['BlogPosting'] : [];
  for (const file of await builtPages()) assert.deepEqual((await structuredData(file)).map(data => data['@type']), expected(file), file);
});

test('each homepage is titled with what the site holds, in its language (home-search::REQ-005)', async () => {
  assert.equal((await headOf('index.html')).querySelector('title').textContent, 'Aloong Planet · Aloong 的独立作品与技术博客');
  assert.equal((await headOf('en/index.html')).querySelector('title').textContent, 'Aloong Planet · Apps, agent tools and notes by Aloong');
});

test('each Blog page is titled in its own language (home-search::REQ-007)', async () => {
  assert.equal((await headOf('blog.html')).querySelector('title').textContent, '博客 · Aloong Planet');
  assert.equal((await headOf('en/blog.html')).querySelector('title').textContent, 'Blog · Aloong Planet');
});

test('every page names the one site icon, a square PNG (home-search::REQ-006)', async () => {
  for (const file of await builtPages()) {
    const icons = Array.from((await headOf(file)).querySelectorAll('link[rel*="icon" i]'), link => [link.getAttribute('rel'), link.getAttribute('href'), link.getAttribute('type')]);
    assert.deepEqual(icons, [['icon', '/favicon.png', 'image/png']], file);
  }
  assert.deepEqual(pngHeader(await readFile(join(await realSite(), 'favicon.png'))), {png: true, width: 192, height: 192});
});
