// Checked by eye, not here: what the site icon shows (home-search::REQ-006/AC-01), beyond that it reaches the picture's four edges.
// Test it here once the tests can compare pictures.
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

test('robots.txt advertises the static and daily sitemaps', async () => {
  const directives = (await readBuilt('robots.txt')).split(/[\r\n]+/).map(line => line.split('#')[0].trim()).filter(Boolean);
  assert.deepEqual(directives, ['Sitemap: https://aloongplanet.com/sitemap.xml', 'Sitemap: https://aloongplanet.com/sitemap-ai-daily.xml']);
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
 * A PNG picture's pixels, each as red, green, blue and alpha from 0 (clear) to 255 (solid; also what a picture without an alpha
 * channel has). Reads true-colour pictures of 8 bits a channel, with or without an alpha channel, and refuses any other kind.
 * @param {Buffer} bytes
 */
const pngPicture = bytes => {
  const chunks = pngChunks(bytes);
  const [width, height, depth, colourType, interlace] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20), bytes[24], bytes[25], bytes[28]];
  assert.ok(depth === 8 && (colourType === 2 || colourType === 6) && interlace === 0 && !chunks.some(chunk => chunk.type === 'tRNS'), `a PNG of depth ${depth}, colour type ${colourType} and interlace ${interlace} is not read here`);
  const [size, packed] = [colourType === 6 ? 4 : 3, inflateSync(Buffer.concat(chunks.filter(chunk => chunk.type === 'IDAT').map(chunk => chunk.data)))];
  const [row, values] = [width * size, Buffer.alloc(width * size * height)];
  assert.equal(packed.length, (row + 1) * height);
  // Each row is stored as its filter's number, then each value less what the filter predicts from the values to its left, above it and above its left.
  for (let y = 0; y < height; y++) {
    const filter = packed[y * (row + 1)];
    assert.ok(filter <= 4, `row ${y} has filter ${filter}`);
    for (let x = 0; x < row; x++) {
      const at = y * row + x;
      const [left, up, corner] = [x >= size ? values[at - size] : 0, y ? values[at - row] : 0, x >= size && y ? values[at - row - size] : 0];
      const [toLeft, toUp, toCorner] = [left, up, corner].map(value => Math.abs(left + up - corner - value));
      const nearest = toLeft <= toUp && toLeft <= toCorner ? left : toUp <= toCorner ? up : corner;
      values[at] = packed[y * (row + 1) + 1 + x] + [0, left, up, left + up >> 1, nearest][filter];
    }
  }
  return {width, height, pixel: (x, y) => [...values.subarray((y * width + x) * size, (y * width + x) * size + 3), size === 4 ? values[(y * width + x) * size + 3] : 255]};
};
/** Every pixel of a picture, as its place and its four values. @param {ReturnType<typeof pngPicture>} picture */
const pixelsOf = picture => Array.from({length: picture.width * picture.height}, (_, at) => ({x: at % picture.width, y: Math.floor(at / picture.width), values: picture.pixel(at % picture.width, Math.floor(at / picture.width))}));
/** The box around the given pixels: its left, top, right and bottom edges, counted from the picture's top left corner. @param {{x: number, y: number}[]} pixels */
const boxOf = pixels => [Math.min(...pixels.map(({x}) => x)), Math.min(...pixels.map(({y}) => y)), Math.max(...pixels.map(({x}) => x)) + 1, Math.max(...pixels.map(({y}) => y)) + 1];
/**
 * Asserts a square picture is the planet on a clear ground (home-search::REQ-006/AC-02, home-search::REQ-006/AC-04) that reaches the
 * picture's four edges (home-search::REQ-006/AC-01): nothing is drawn outside the circle that touches the four edges, and what is drawn touches all four.
 * @param {Buffer} bytes @param {number} side @param {string} name
 */
const assertPlanetOnClearGround = (bytes, side, name) => {
  assert.deepEqual(pngHeader(bytes), {png: true, width: side, height: side}, name);
  const drawn = pixelsOf(pngPicture(bytes)).filter(({values: [,,, alpha]}) => alpha > 0);
  assert.deepEqual(drawn.filter(({x, y}) => Math.hypot(x + .5 - side / 2, y + .5 - side / 2) > side / 2).map(({x, y}) => [x, y]), [], `${name} draws on its ground`);
  assert.deepEqual(boxOf(drawn), [0, 0, side, side], name);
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

test('the site icon is the planet from edge to edge of a square PNG, on a clear ground (home-search::REQ-006/AC-01, home-search::REQ-006/AC-02)', async () => {
  assertPlanetOnClearGround(await readFile(join(await realSite(), 'favicon.png')), 192, 'favicon.png');
});

test('the Apple touch icon is a square PNG with the planet at the centre of a solid white ground (home-search::REQ-006/AC-03)', async () => {
  const icon = await readFile(join(await realSite(), 'apple-touch-icon.png'));
  assert.deepEqual(pngHeader(icon), {png: true, width: 180, height: 180});
  const pixels = pixelsOf(pngPicture(icon));
  assert.deepEqual(pixels.filter(({values: [,,, alpha]}) => alpha < 255), [], 'the picture is not solid');
  // Where the picture is not white is the planet: 148 pixels across, with the same 16 of white on every side.
  assert.deepEqual(boxOf(pixels.filter(({values}) => values.some(value => value < 255))), [16, 16, 164, 164]);
});

test('favicon.ico holds the icon at three sizes, each the planet on a clear ground (home-search::REQ-006/AC-04)', async () => {
  const pictures = icoPictures(await readFile(join(await realSite(), 'favicon.ico')));
  assert.deepEqual(pictures.map(({width, height}) => [width, height]), [[16, 16], [32, 32], [48, 48]]);
  // The directory's sizes are claims; each picture's own header and pixels are read too.
  for (const {width, picture} of pictures) assertPlanetOnClearGround(picture, width, `the picture listed at ${width}`);
});

import {sampleIssue} from './helpers/ai-daily.mjs';
import {issuePage,archivePage,sitemap} from '../daily/render.ts';

test('daily discovery lists only real issues and a populated archive, with safe Article metadata',()=>{
  const data=sampleIssue();
  const issue='https://aloongplanet.com/ai-daily/2026-02-08';
  const archive='https://aloongplanet.com/ai-daily';
  for (const [page,url] of [[issuePage(data),issue],[archivePage([data]),archive]]) {
    const doc=new JSDOM(page).window.document;
    assert.deepEqual([...doc.querySelectorAll('link[rel=canonical]')].map(i=>i.href),[url]);
    assert.equal(doc.querySelectorAll('link[rel=alternate]').length,0);
    assert.equal(doc.querySelectorAll('h1').length,1);
    assert.equal(doc.querySelectorAll('link[rel=icon],link[rel=apple-touch-icon]').length,2);
    assert.equal(doc.title,url===issue?'2026-02-08 · 模型更新 </script> & 开发工具 · AI 日报 · Aloong Planet':'AI 日报 · Aloong Planet');
    const blocks=doc.querySelectorAll('script[type="application/ld+json"]');
    assert.equal(blocks.length,url===issue?1:0);
    if(url===issue) {
      const article=JSON.parse(blocks[0].textContent);
      assert.equal(article['@type'],'Article');
      assert.equal(article.headline,'模型更新 </script> & 开发工具');
      assert.equal(article.url,issue);
      assert.equal(article.mainEntityOfPage,issue);
      assert.equal(article.description,'新的工具支持本地测试。');
      assert.deepEqual(article.publisher,{'@type':'Organization',name:'Aloong Planet',url:'https://aloongplanet.com/'});
      assert.equal(article.datePublished,'2026-02-08T00:09:03.000Z');
      assert.equal(article.dateModified,'2026-02-08T04:00:00.000Z');
      assert.equal(article.inLanguage,'zh-CN');
      assert.equal(doc.querySelector('meta[name=description]').content,'新的工具支持本地测试。');
    }
  }
  for (const [rows,expected] of [[[],[]],[[data],[archive,issue]]]) {
    const xml=new JSDOM(sitemap(rows),{contentType:'application/xml'}).window.document;
    assert.deepEqual([...xml.querySelectorAll('loc')].map(l=>l.textContent),expected);
  }
});
