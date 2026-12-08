// Checked by eye, not here: what the site icon shows (home-search::REQ-006/AC-01), and the planet's size and place on the Apple touch
// icon's white ground (home-search::REQ-006/AC-03). Test them here once the tests can compare pictures.
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {test} from 'node:test';
import {inflateSync} from 'node:zlib';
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

/** The chunks of a PNG file after its signature, in file order. @param {Buffer} bytes */
const pngChunks = bytes => {
  const chunks = [];
  for (let at = 8; at < bytes.length;) {
    const length = bytes.readUInt32BE(at);
    chunks.push({type: bytes.toString('latin1', at + 4, at + 8), data: bytes.subarray(at + 8, at + 8 + length)});
    at += 12 + length;
  }
  return chunks;
};
/**
 * The top left pixel of a PNG picture: its colour, and its alpha from 0 (clear) to 255 (solid; also what a picture without an alpha
 * channel has). Reads true-colour pictures of 8 bits a channel, with or without an alpha channel, and refuses any other kind.
 * @param {Buffer} bytes
 */
const topLeftPixel = bytes => {
  const chunks = pngChunks(bytes);
  const [depth, colourType] = [bytes[24], bytes[25]];
  assert.ok(depth === 8 && (colourType === 2 || colourType === 6) && !chunks.some(chunk => chunk.type === 'tRNS'), `a PNG of depth ${depth} and colour type ${colourType} is not read here`);
  // A row opens with its filter's number. Every filter adds to a pixel only what lies to its left and above it, which for this pixel is nothing.
  const [, red, green, blue, alpha] = inflateSync(Buffer.concat(chunks.filter(chunk => chunk.type === 'IDAT').map(chunk => chunk.data)));
  return {rgb: [red, green, blue], alpha: colourType === 6 ? alpha : 255};
};
/** The pictures an ICO file holds, in the order of its directory: the side its directory gives each, and the picture's own bytes. @param {Buffer} bytes */
const icoPictures = bytes => {
  assert.deepEqual([bytes.readUInt16LE(0), bytes.readUInt16LE(2)], [0, 1], 'the file does not open as an ICO');
  return Array.from({length: bytes.readUInt16LE(4)}, (_, at) => {
    const entry = bytes.subarray(6 + at * 16, 22 + at * 16);
    return {width: entry[0], height: entry[1], picture: bytes.subarray(entry.readUInt32LE(12), entry.readUInt32LE(12) + entry.readUInt32LE(8))};
  });
};

test('every page names the site icon and the Apple touch icon, one of each and no other (home-search::REQ-006/AC-02, home-search::REQ-006/AC-03, home-search::REQ-006/AC-04)', async () => {
  for (const file of await builtPages()) {
    const icons = Array.from((await headOf(file)).querySelectorAll('link[rel*="icon" i]'), link => [link.getAttribute('rel'), link.getAttribute('href'), link.getAttribute('type')]);
    assert.deepEqual(icons, [['icon', '/favicon.png', 'image/png'], ['apple-touch-icon', '/apple-touch-icon.png', null]], file);
  }
});

test('the site icon is a square PNG on a clear ground (home-search::REQ-006/AC-02)', async () => {
  const icon = await readFile(join(await realSite(), 'favicon.png'));
  assert.deepEqual(pngHeader(icon), {png: true, width: 192, height: 192});
  assert.equal(topLeftPixel(icon).alpha, 0);
});

test('the Apple touch icon is a square PNG on a solid white ground (home-search::REQ-006/AC-03)', async () => {
  const icon = await readFile(join(await realSite(), 'apple-touch-icon.png'));
  assert.deepEqual(pngHeader(icon), {png: true, width: 180, height: 180});
  assert.deepEqual(topLeftPixel(icon), {rgb: [255, 255, 255], alpha: 255});
});

test('favicon.ico holds the icon at three sizes, each on a clear ground (home-search::REQ-006/AC-04)', async () => {
  const pictures = icoPictures(await readFile(join(await realSite(), 'favicon.ico')));
  assert.deepEqual(pictures.map(({width, height}) => [width, height]), [[16, 16], [32, 32], [48, 48]]);
  // The directory's sizes are claims; each picture's own header and corner are read too.
  for (const {width, picture} of pictures) {
    assert.deepEqual(pngHeader(picture), {png: true, width, height: width}, `the picture listed at ${width}`);
    assert.equal(topLeftPixel(picture).alpha, 0, `the picture listed at ${width}`);
  }
});
