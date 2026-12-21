import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {job,localCloud,draft,correct} from './helpers/ai-daily.mjs';
import {readBuilt} from './helpers/built-site.mjs';
import {onRequest} from '../functions/[[path]].ts';
import {publish} from '../daily/publisher.ts';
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
  assert.equal(empty.querySelector('main p').textContent,'首期日报还在准备中。');
  assert.equal(empty.querySelector('footer a').href,'/');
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
  // Historical content and corrections remain plain text even where new drafts would fail the style check.
  const sample=job(db,'2026-02-28',2);
  await publish(...sample);
  const {body}=await latest(db);
  body.title=data.title;
  body.groups[0].stories[0].text=data.stories[0].text;
  body.groups[0].stories[0].url='https://openai.com/index/tool-2026-02-28-0';
  body.groups[1].stories[0].note=data.stories[1].note;
  await release(db,'2026-03-01',body,new Date('2026-03-01T00:00:00Z'));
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
  const map=await get(db,'/sitemap-ai-daily.xml');
  assert.equal(map.status,503);
  assert.equal(map.headers.get('x-robots-tag'),'noindex');
  assert.doesNotMatch(await map.text(),/2026-12-04/);
  assert.equal((await page(db,'/')).querySelectorAll('.ap-home-post').length,4);
});

test('an unreadable date cannot create a neighbor link or enter the sitemap',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  for (const day of ['2026-05-01','2026-05-03','2026-05-05']) await publish(...job(db,day));
  await db.exec("UPDATE editions SET modified='invalid' WHERE day='2026-05-03'");
  assert.equal((await get(db,'/sitemap-ai-daily.xml')).status,503);
  await db.exec("UPDATE editions SET modified=published WHERE day='2026-05-03'");
  await db.prepare('UPDATE editions SET day=? WHERE day=?').bind('2026-05-03" onclick="x','2026-05-03').run();
  for(const path of ['/ai-daily/2026-05-01','/ai-daily/2026-05-05','/sitemap-ai-daily.xml']) {
    const result=await get(db,path);
    assert.equal(result.status,503);
    assert.doesNotMatch(await result.text(),/onclick/);
  }
});

test('the compact reading pages carry the issue facts and the single-story lead needs no sidebar',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const day='2026-06-01';
  await publish(...job(db,day));
  for(const [path,summary,expected] of [
    ['/',draft().summary,['第 1 期','2026-06-01','1 条要闻']],
    ['/en/','The tools support local testing.',['Issue 1','2026-06-01','1 story']]
  ]) {
    const home=await page(db,path);
    assert.equal(home.querySelector('.ap-daily-lead p').textContent,summary);
    assert.equal(home.querySelector('.ap-daily-lead a').href,'/ai-daily/2026-06-01');
    assert.deepEqual([...home.querySelectorAll('#ai-daily .ap-daily-meta > *')].map(e=>e.textContent),expected);
    assert.equal(home.querySelector('.ap-daily-more'),null);
  }
  const archive=await page(db,'/ai-daily');
  assert.equal(archive.querySelector('.ap-daily-archive header span').textContent,'共 1 期');
  assert.equal(archive.querySelector('.ap-daily-row h3').textContent,draft().title);
  assert.equal(archive.querySelector('.ap-daily-row p').textContent,draft().summary);
  assert.match(archive.querySelector('time').textContent,/01周一/);
  assert.equal(archive.querySelector('.ap-daily-row').hreflang,'zh-CN');
  assert.match(archive.querySelector('footer').textContent,/AI 根据公开报道整理/);
  const issue=await page(db,'/ai-daily/'+day);
  assert.equal(issue.querySelector('header > p').textContent,draft().intro);
  assert.match(issue.querySelector('header').textContent,/第 1 期[\s\S]*AI 根据公开报道整理[\s\S]*1 条要闻/);
  assert.equal(issue.querySelector('.ap-daily-toc a').textContent,'模型动态01');
  assert.equal(issue.querySelector('article p').textContent,draft().stories[0].text);
  assert.equal(issue.querySelector('article .ap-daily-note').textContent,'观察'+draft().stories[0].note);
  assert.match(issue.querySelector('.ap-daily-text section:last-of-type').textContent,/接下来关注下一步要核对各个平台的兼容性测试清单/);
  assert.equal(issue.querySelector('a[href="#top"]').textContent,'回到顶部');
  assert.equal(issue.querySelector('footer a[href="/"]').textContent,'返回首页');
  assert.equal(issue.querySelectorAll('a[href="/ai-daily"][hreflang="zh-CN"]').length,2);
  assert.equal(issue.querySelectorAll('.ap-daily-pager a').length,1);
});

test('only explicit public reader paths and the visitor endpoint run Pages code',async()=>{
  const routes=JSON.parse(await readBuilt('_routes.json'));
  assert.deepEqual(routes.include.sort(),['/','/ai-daily','/ai-daily.html','/ai-daily/*','/api/visitor','/en/','/sitemap-ai-daily.xml']);
  assert.deepEqual(routes.exclude,[]);
});

test('the sitemap excludes unreadable data even when a JSON boolean compares equal to a number in SQLite',async t=>{
  const {cloud,db}=await localCloud();
  t.after(()=>cloud.dispose());
  await publish(...job(db,'2026-06-02'));
  for(const change of [
    "body=json_set(body,'$.version',json('true'))",
    "body=json_set(body,'$.version',1),modified='2026-06-01T00:00:00.000Z'"
  ]) {
    await db.prepare('UPDATE editions SET '+change).run();
    const result=await get(db,'/sitemap-ai-daily.xml');
    assert.equal(result.status,503);
    assert.equal(result.headers.get('x-robots-tag'),'noindex');
  }
});

test('the archive pairs the next two headlines in reading order with their own sources',async t=>{
  const {cloud,db}=await localCloud();
  t.after(()=>cloud.dispose());
  await publish(...job(db,'2026-05-02',4));
  const {body}=await latest(db);
  const [second,third]=body.groups[1].stories;
  Object.assign(second,{source:'Google AI',url:'https://blog.google/ai/tools'});
  Object.assign(third,{source:'Anthropic',url:'https://www.anthropic.com/news/models'});
  await release(db,'2026-06-03',body,new Date('2026-06-03T00:04:00Z'));
  const archive=await page(db,'/ai-daily');
  const row=archive.querySelector('.ap-daily-row');
  assert.deepEqual([...row.querySelectorAll('.ap-daily-picks > div')].map(e=>e.textContent),
    ['Google AI'+draft(3).stories[1].headline,'Anthropic'+draft(3).stories[2].headline]);
});
