import assert from 'node:assert/strict';
import {test} from 'node:test';
import {JSDOM} from 'jsdom';
import {readBuilt} from './helpers/built-site.mjs';

for (const [file, address, description] of [
  ['index.html', 'https://aloongplanet.com/', 'Aloong 的个人星球：分享独立作品，记录技术、创造和生活。'],
  ['en/index.html', 'https://aloongplanet.com/en/', "Aloong's personal planet: independent work, and notes on technology, making and life."],
]) {
  test(`${file} supplies a small share card in its own language`, async () => {
    const {head} = new JSDOM(await readBuilt(file)).window.document;
    for (const [property, expected] of Object.entries({
      'og:site_name': 'Aloong Planet', 'og:type': 'website', 'og:title': 'Aloong Planet',
      'og:description': description, 'og:url': address,
    })) assert.deepEqual(Array.from(head.querySelectorAll(`meta[property="${property}"]`), tag => tag.content), [expected]);
    assert.equal(head.querySelector('meta[name="twitter:card"]').content, 'summary');
    assert.equal(head.querySelector('meta[property="og:image"], meta[property^="og:image:"], meta[name="twitter:image"], meta[property="twitter:image"]'), null);
  });
}
