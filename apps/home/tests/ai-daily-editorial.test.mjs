import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {localCloud,sampleIssue,correct,release,bodyFor} from './helpers/ai-daily.mjs';
import {edition} from '../daily/store.ts';
import {validateBody,storiesOf} from '../daily/issue.ts';
import {issuePage} from '../daily/render.ts';

const day='2026-06-07';
const end=Date.parse(day);

test('a multi-source brief lists both citations and rejects forged attribution',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const body=bodyFor(day);
  Object.assign(storiesOf(body)[0],{brief:true,published:'2026-06-06T02:00:00.000Z',
    also:[{source:'TechCrunch AI',url:'https://techcrunch.com/news/model',originalTitle:'More reporting'}]});
  await release(db,day,body,new Date(end));
  const issue=await edition(db,day);
  const story=storiesOf(issue.body)[0];
  const doc=new JSDOM(issuePage(issue)).window.document;
  assert.equal(doc.querySelectorAll('article a').length,2);
  assert.equal(doc.querySelectorAll('aside li').length,2);
  assert.equal(doc.querySelector('article small').textContent,'快讯');
  assert.equal(doc.querySelector('aside time').dateTime,'2026-06-06');
  assert.equal(JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent).citation.length,2);
  story.also[0].url='https://openai.com/invented';
  assert.throws(()=>validateBody(issue.body));
});

test('reading an earlier issue cannot turn an unchanged body into a correction',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const {body}=sampleIssue();
  const original=storiesOf(body)[0];
  delete original.published;
  delete original.brief;
  delete original.also;
  const time=new Date(end).toISOString();
  await db.prepare("INSERT INTO editions VALUES (?,1,1,?,?,'',?)").bind(day,time,time,JSON.stringify(body)).run();
  const recovered=await edition(db,day);
  assert.equal(JSON.stringify(recovered.body),JSON.stringify(body));
  assert.equal(await correct(db,day,1,recovered.body,'更正说明',new Date(end+5000)),false);
  const doc=new JSDOM(issuePage(recovered)).window.document;
  assert.equal(doc.querySelector('.ap-daily-cover'),null);
  assert.equal(doc.querySelector('article a').href,original.url);
});
