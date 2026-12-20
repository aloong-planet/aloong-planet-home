import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {job,localCloud,draft} from './helpers/ai-daily.mjs';
import {readBuilt} from './helpers/built-site.mjs';
import {onRequest} from '../functions/[[path]].ts';
import {publish} from '../daily/publisher.ts';
import {correct} from './helpers/ai-daily.mjs';
import {latest,release} from '../daily/store.ts';

const assets={fetch:async url=>{
  const path=new URL(url).pathname;
  return new Response(await readBuilt(path==='/404'?'404.html':path.slice(1)+'index.html'));
}};
const get=(db,path,options={})=>onRequest({request:new Request('https://example.pages.dev'+path,options),env:{AI_DAILY:db,ASSETS:assets}});
const page=async(db,path)=>new JSDOM(await (await get(db,path)).text()).window.document;

test('an empty archive has no placeholder. Invalid dates and missing editions return the real missing page',async t=>{
  const {cloud,db}=await localCloud();
  t.after(()=>cloud.dispose());
  const empty=await page(db,'/ai-daily');
  assert.equal(empty.querySelector('meta[name=robots]').content,'noindex');
  assert.equal(empty.querySelectorAll('li').length,0);
  for (const suffix of ['2026-02-29','2026-2-1','2026-11-04','nested/unknown']) {
    const missing=await get(db,'/ai-daily/'+suffix);
    assert.equal(missing.status,404);
    const text=await missing.text();
    assert.match(text,/走丢了/);
    assert.doesNotMatch(text,/visitor\.js/);
  }
  assert.equal((await get(db,'/ai-daily/',{method:'HEAD'})).status,301);
  assert.equal((await get(db,'/ai-daily',{method:'POST'})).status,405);
});

test('an unavailable binding preserves homepage assets and gives daily reads a temporary status',async()=>{
  for (const path of ['/','/en/']) {
    const document=await page(undefined,path);
    assert.equal(document.querySelectorAll('.ap-home-post').length,4);
    assert.equal(document.querySelector('#ai-daily a').getAttribute('href'),'/ai-daily');
    assert.equal(document.querySelectorAll('#ai-daily time').length,0);
  }
  for (const path of ['/ai-daily','/sitemap-ai-daily.xml','/ai-daily/2026-02-01']) {
    const result=await get(undefined,path);
    assert.equal(result.status,503);
    assert.equal(result.headers.get('X-Robots-Tag'),'noindex');
  }
});

test('a stored correction is visible on a fresh read and hostile content is inert on every reading surface',async t=>{
  const {cloud,db}=await localCloud();
  t.after(()=>cloud.dispose());
  const data=draft(2);
  data.title='新模型 </script><script src="/injected"></script> & "$&"';
  data.stories[0].text='工具 <form><img src="//x"><iframe src="file:///"></iframe></form>';
  data.stories[1].note='观察 <style>body{display:none}</style>';
  await publish(...job(db,'2026-03-01',2,data));
  const item=await latest(db);
  const path='/ai-daily/2026-03-01';
  for (const url of ['/', '/ai-daily',path]) {
    const document=await page(db,url);
    assert.equal(document.querySelectorAll('script[src="/injected"], form, img[src="//x"], iframe, style').length,0);
    assert.match(document.body.textContent,/新模型 <\/script><script src="\/injected">/);
    assert.doesNotMatch(document.body.textContent,/08:00|北京时间/);
  }
  const issue=await page(db,path);
  assert.equal(issue.querySelectorAll('article').length,2);
  const source=issue.querySelector('article a');
  assert.equal(source.href,'https://openai.com/index/tool-2026-02-28-0');
  assert.equal(source.target,'_blank');
  assert.match(source.rel,/noreferrer/);
  const revision=structuredClone(item.body);
  revision.title='更正后的标题';
  const revised=new Date('2026-03-01T01:00:00Z');
  for (const value of ['javascript:x','https://openai.com@bad.example.com/','https://openai.com.evil.example/','https://user@openai.com/test','http://openai.com/news']) {
    const invalid=structuredClone(revision);
    invalid.groups[0].stories[0].url=value;
    await assert.rejects(correct(db,item.day,1,invalid,'补充来源',revised));
  }
  await assert.rejects(release(db,'2026-03-02',{...revision,version:2},revised));
  assert.equal(await correct(db,item.day,1,revision,'补充原文细节',revised),true);
  const changed=await get(db,'/',{headers:{'If-None-Match':'"old"'}});
  assert.equal(changed.status,200);
  assert.match(await changed.text(),/更正后的标题/);
  assert.match((await page(db,path)).body.textContent,/补充原文细节/);
  assert.match((await page(db,'/ai-daily')).body.textContent,/更正后的标题/);
  assert.match(await (await get(db,'/sitemap-ai-daily.xml')).text(),/<lastmod>2026-03-01T01:00:00.000Z<\/lastmod>/);
});

test('a newer stored format does not become a fabricated missing date or an unsafe page',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  await publish(...job(db,'2026-12-04'));
  await db.prepare("UPDATE editions SET body=json_set(body,'$.version',2)").run();
  assert.equal((await get(db,'/ai-daily/2026-12-04')).status,503);
  assert.equal((await get(db,'/ai-daily')).status,503);
  assert.equal((await page(db,'/')).querySelectorAll('.ap-home-post').length,4);
});
