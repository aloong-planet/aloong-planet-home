// What the share image shows (share-cards::REQ-004: the portrait, the dog, the greeting and the site's name) is checked by eye;
// no case reads its pixels. Read them here if the build ever draws the image itself.
// That the build ships the image at the address the pages publish is the build script's case in blog.test.mjs.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {JSDOM} from 'jsdom';
import {readBuilt} from './helpers/built-site.mjs';
import {pngHeader} from './helpers/png.mjs';

// share-cards::REQ-001 for the homepages, share-cards::REQ-003 for the Blog pages.
for (const [file, address, title, description] of [
  ['index.html', 'https://aloongplanet.com/', 'Aloong Planet · Aloong 的独立作品与技术博客', 'Aloong 的个人星球：分享独立作品，记录技术、创造和生活。'],
  ['en/index.html', 'https://aloongplanet.com/en/', 'Aloong Planet · Apps, agent tools and notes by Aloong', "Aloong's personal planet: independent work, and notes on technology, making and life."],
  ['blog.html', 'https://aloongplanet.com/blog', '博客 · Aloong Planet', '关于技术、作品，以及创造的过程。把值得留下的想法，慢慢写下来。'],
  ['en/blog.html', 'https://aloongplanet.com/en/blog', 'Blog · Aloong Planet', 'On technology, my work, and the process of making things. Writing down, slowly, the ideas worth keeping.'],
]) {
  test(`${file} supplies a large share card with the site's share image, in its own language`, async () => {
    const {head} = new JSDOM(await readBuilt(file)).window.document;
    for (const [property, expected] of Object.entries({
      'og:site_name': 'Aloong Planet', 'og:type': 'website', 'og:title': title,
      'og:description': description, 'og:url': address, 'og:image': 'https://aloongplanet.com/assets/share-card.png',
    })) assert.deepEqual(Array.from(head.querySelectorAll(`meta[property="${property}"]`), tag => tag.content), [expected], property);
    assert.deepEqual(Array.from(head.querySelectorAll('meta[name="twitter:card"]'), tag => tag.content), ['summary_large_image']);
  });
}

test("the site's share image is a PNG of the size a large card shows (share-cards::REQ-004)", async () => {
  assert.deepEqual(pngHeader(await readFile(new URL('../assets/share-card.png', import.meta.url))), {png: true, width: 1200, height: 630});
});

import {sampleIssue} from './helpers/ai-daily.mjs';
import {issuePage,archivePage} from '../daily/render.ts';

test('the daily archive and article identify the pages that a shared link opens',()=>{
  const item=sampleIssue();
  for (const [page,type] of [[issuePage(item),'article'],[archivePage([item]),'website']]) {
    const doc=new JSDOM(page).window.document;
    const prop=key=>doc.querySelector('meta[property="'+key+'"]').content;
    assert.equal(prop('og:type'),type);
    assert.equal(prop('og:site_name'),'Aloong Planet');
    assert.equal(prop('og:title'),doc.title);
    assert.equal(prop('og:description'),doc.querySelector('meta[name=description]').content);
    assert.equal(prop('og:image'),'https://aloongplanet.com/assets/share-card.png');
    assert.equal(prop('og:url'),doc.querySelector('link[rel=canonical]').href);
    assert.equal(doc.querySelector('meta[name="twitter:card"]').content,'summary_large_image');
    if (type==='article') {
      assert.equal(prop('article:published_time'),'2026-02-08T00:09:03.000Z');
      assert.equal(prop('article:modified_time'),'2026-02-08T04:00:00.000Z');
    }
  }
});
