import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collect, parseFeed, windowFor} from '../daily/sources.ts';

const end = Date.parse('2026-01-01T00:00:00Z');
const window = windowFor(end);
const rss = (items) => `<rss><channel>${items}</channel></rss>`;
const report = (when, slug, extra = '') => `<item><title><![CDATA[An AI model &amp; its limits]]></title>
<link>https://openai.com/index/${slug}</link><pubDate>${when}</pubDate><description><![CDATA[<p>An overview.</p>]]></description>${extra}</item>`;

test('a delayed New Year run uses the scheduled window and canonical links', () => {
  const xml = rss([
    report('Wed, 31 Dec 2025 00:00:00 GMT','new?utm_source=feed#one'),
    report('Thu, 01 Jan 2026 00:00:00 GMT','tomorrow'),
    report('Tue, 30 Dec 2025 23:59:59 GMT','yesterday'),
    report('Wed, 31 Dec 2025 05:00:00 GMT','new').replace('An AI model','An updated model'),
    report('invalid','invalid')
  ].join(''));
  assert.equal(window.day,'2026-01-01');
  const items = parseFeed('OpenAI', xml, window);
  assert.deepEqual(items.map(i=>[i.url,i.title,i.excerpt]), [['https://openai.com/index/new','An AI model & its limits','An overview.']]);
});

// Shapes follow the six public feeds, including alternate-link attributes in either order and the date outside Anthropic's link.
for (const [name, xml, expected] of [
  ['Anthropic', '<ul><li data-listing-row="example"><div><a href="/news/example"><span><h3>Agent tools</h3></span></a><a href="/news/example"><p>Text</p></a><a href="/news/announcements">Announcements</a><time>Dec 31, 2025</time></div></li></ul>', 'https://www.anthropic.com/news/example'],
  ['Google AI',rss('<item><title>AI</title><link>https://blog.google/ai/news/</link><media:description>Caption</media:description><description>&lt;img src="a"&gt;Text</description><pubDate>Wed, 31 Dec 2025 11:00:00 +0000</pubDate></item>'),'https://blog.google/ai/news/'],
  ['TechCrunch AI',rss('<item><title>AI</title><link>https://techcrunch.com/news/</link><dc:creator>Author</dc:creator><description>Text</description><pubDate>Wed, 31 Dec 2025 11:00:00 +0000</pubDate></item>'),'https://techcrunch.com/news/'],
  ['The Verge AI','<feed><entry><title type="html"><![CDATA[AI]]></title><link rel="alternate" type="text/html" href="https://www.theverge.com/ai/1"/><published>2025-12-30T20:00:00-05:00</published><updated>2026-01-01T09:00:00Z</updated><content type="html">Text</content></entry></feed>', 'https://www.theverge.com/ai/1'],
  ['Simon Willison','<feed><entry><title>AI</title><link href="https://simonwillison.net/news/" rel="alternate"/><updated>2025-12-31T10:40:00Z</updated><summary type="html">&lt;p&gt;Text&lt;/p&gt;</summary></entry></feed>', 'https://simonwillison.net/news/']
]) test(name+' supplies a dated story',()=>{
  assert.deepEqual(parseFeed(name,xml,window).map(i=>[i.url,i.excerpt]),[[expected,'Text']]);
});

test('metadata without articles is quiet while unrelated or broken XML fails',()=>{
  const channel=rss('<title>News</title><link>https://openai.com/</link><description>Latest</description>');
  const atom='<feed xmlns="http://www.w3.org/2005/Atom"><title>AI</title><id>https://www.theverge.com/</id><updated>2025-12-31T01:00Z</updated></feed>';
  assert.deepEqual(parseFeed('OpenAI',channel,window),[]);
  assert.deepEqual(parseFeed('The Verge AI',atom,window),[]);
  for(const value of ['<rss/>','<html><feed/></html>','<feed><entry/></feed>',rss('<item><title>missing link</title></item>')])
    assert.throws(()=>parseFeed('OpenAI',value,window));
});

test('a failed, oversized or redirected source is isolated from usable reporting and a quiet source',async()=>{
  const results = await collect(window, {
    'OpenAI': async()=>new Response(rss(report('Wed, 31 Dec 2025 02:00:00 GMT','usable'))),
    'Google AI': async()=>Response.redirect('https://other.example/'),
    'Anthropic': async()=>new Response('<li data-listing-row><a href="/news/old"><h3>Earlier</h3></a><time>Dec 1, 2025</time></li>'),
    'TechCrunch AI': async()=>new Response('x'.repeat(2_100_000)),
    'The Verge AI': async()=>new Response('<feed><entry>'),
    'Simon Willison': async()=>{throw new DOMException('timed out','TimeoutError')}
  });
  assert.deepEqual(results.candidates.map(i=>i.url),['https://openai.com/index/usable']);
  assert.deepEqual(results.outcomes,{'OpenAI':1,'Google AI':'failed','Anthropic':0,'TechCrunch AI':'failed','The Verge AI':'failed','Simon Willison':'failed'});
});

test('an XML field cannot end with half a character at the input limit',()=>{
  const item=spaces=>rss('<item><title>新模型'+' '.repeat(spaces)+'𠮷</title><link>https://openai.com/index/demo</link><pubDate>2025-12-31</pubDate></item>');
  assert.equal(parseFeed('OpenAI',item(5996),window)[0].title,'新模型');
  assert.equal(parseFeed('OpenAI',item(5995),window)[0].title,'新模型 𠮷');
});

test('items outside a closed or unopened RSS channel cannot become candidates',()=>{
  const sibling='<other>'+report('2025-12-31','unrelated')+'</other>';
  assert.deepEqual(parseFeed('OpenAI','<rss>'+sibling+'<channel/>'+sibling+'</rss>',window),[]);
});
