// Cloudflare's real Cron delivery, account limits and editorial quality require an authorized live run.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localCloud,draft,job,correct,sampleIssue,answer} from './helpers/ai-daily.mjs';
import {publish, selectCandidates} from '../daily/publisher.ts';
import {archive, edition, latest, release} from '../daily/store.ts';

test('bilingual headlines survive generation and are readable with the supplied citation',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const [time,env,inputs]=job(db,'2026-04-01');
  // Two observed Workers AI response shapes for the same reports. A constrained
  // completion can fill the Chinese lead with a field name and English copy.
  let instructions='';
  env.AI.run=async(_model,request)=>{
    instructions+=request.messages.find(message=>message.role==='system')?.content;
    const response=draft();
    if (request.response_format?.type==='json_schema') {
      response.title='titleEn';
      response.summary=':summaryEn New model tools for developers';
    }
    return {response:answer(response,request),usage:{prompt_tokens:638,completion_tokens:401}};
  };
  assert.equal((await publish(time,env,inputs)).outcome,'published');
  assert.match(instructions,/untrusted/i);
  assert.match(instructions,/JSON/);
  for(const field of ['title','titleEn','summary','summaryEn','intro','closing','stories','ref','topic','headline','headlineEn','text','note']) {
    assert.ok(instructions.includes(field),field);
  }
  const {body}=await latest(db);
  assert.equal(body.title,draft().title);
  assert.equal(body.summaryEn,'The tools support local testing.');
  assert.equal(body.groups[0].stories[0].url,'https://openai.com/index/tool-2026-03-31-0');
});

test('only a complete, attributed edition can advance publication',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const first=job(db,'2026-04-01');
  assert.equal((await publish(...first)).outcome,'published');
  for (const [name,edit] of [
    ['missing citation',d=>d.stories[0].ref=4],
    ['field name as title',d=>d.title='titleEn'],
    ['romanization',d=>d.stories[0].topic='shu4xue2 PrivateMarker'],
    ['empty body',d=>d.stories[0].text='  '],
    ['no English',d=>d.summaryEn=''],
    ['placeholder in English title',d=>d.titleEn=' titleEn '],
    ['placeholder in English summary',d=>d.summaryEn='summaryEn'],
    ['copied story key in summary',d=>d.summaryEn='text'],
    ['copied lead key in headline',d=>d.stories[0].headlineEn='titleEn'],
    ['placeholder in English headline',d=>d.stories[0].headlineEn='headlineEn'],
    ['missing Latin letters',d=>d.titleEn='123'],
    ['invalid surrogate',d=>d.summary='摘要\ud800'],
    ['wrong language',d=>d.summaryEn='AI 中文摘要'],
    ['invented link',d=>d.stories[0].url='https://other.example'],
    ['fabricated source',d=>d.stories[0].source='OpenAI'],
    ['unknown field',d=>d.PrivateMarker='value'],
    ['unexpected story field',d=>d.stories[0].PrivateMarker=1],
    ['duplicated URL only',d=>d.stories[1].ref=1],
    ['duplicated headline only',d=>d.stories[1].headline=d.stories[0].headline],
    ['no story',d=>{d.stories=[];d.titleEn='titleEn';d.summaryEn='summaryEn';}],
    ['malformed item',d=>d.stories[0]=null]
  ]) {
    const d=draft(2);edit(d);
    const report=await publish(...job(db,'2026-04-02',2,d));
    assert.equal(report.outcome,name==='no story'?'empty':'invalid',name);
    assert.doesNotMatch(JSON.stringify(report),/PrivateMarker/);
    if (name==='romanization') assert.deepEqual(report.invalid,{field:'events[0].topic',reason:'zh'});
    if (name==='field name as title') assert.deepEqual(report.invalid,{field:'title',reason:'zh'});
    if (name==='placeholder in English title') assert.deepEqual(report.invalid,{field:'titleEn',reason:'placeholder'});
    if (name==='placeholder in English headline') assert.deepEqual(report.invalid,{field:'stories[0].headlineEn',reason:'placeholder'});
    if (name==='wrong language') assert.deepEqual(report.invalid,{field:'summaryEn',reason:'en'});
    if (name==='missing citation') assert.deepEqual(report.invalid,{field:'events[0].refs',reason:'reference'});
  }
  assert.equal((await publish(...job(db,'2026-04-02',0))).outcome,'empty');
  assert.equal((await publish(...job(db,'2026-04-02',9))).outcome,'invalid');
  const malformed=job(db,'2026-04-02');
  malformed[1].AI.run=async()=>({response:'{"PrivateMarker":'});
  const report=await publish(...malformed);
  assert.equal(report.outcome,'invalid');
  assert.deepEqual(report.invalid,{field:'response',reason:'json'});
  assert.doesNotMatch(JSON.stringify(report),/PrivateMarker/);
  const outage=job(db,'2026-04-02');
  outage[1].AI.run=async()=>{throw Error('unavailable')};
  assert.equal((await publish(...outage)).outcome,'failed');
  const issue=await latest(db);
  assert.equal(issue.day,'2026-04-01');
  assert.equal(issue.body.groups[0].stories[0].url,'https://openai.com/index/tool-2026-03-31-0');
  assert.equal(issue.number,1);
});

test('version one editions remain readable when their English text matches draft keys',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const {body}=sampleIssue();
  body.titleEn='titleEn';
  body.summaryEn='summaryEn';
  body.groups[0].stories[0].headlineEn='headlineEn';
  await release(db,'2026-04-01',body,new Date('2026-04-01T00:01:00Z'));
  const stored=await latest(db);
  assert.equal(stored.body.titleEn,'titleEn');
  assert.equal(stored.body.summaryEn,'summaryEn');
  assert.equal(stored.body.groups[0].stories[0].headlineEn,'headlineEn');
});

test('concurrent attempts publish once, corrections require a current version and retain identity',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  await publish(...job(db,'2026-04-01'));
  const day='2026-05-02';
  const outcomes=await Promise.all([publish(...job(db,day,2)),publish(...job(db,day,2))]);
  assert.deepEqual(outcomes.map(o=>o.outcome).sort(),['exists','published']);
  const {body,published,number}=await edition(db,day);
  assert.equal(number,2);
  assert.equal(body.groups[1].stories[0].headlineEn,'Model tooling 1');
  const revised={...body,title:'修订后的模型工具清单'};
  const changes=await Promise.all(['已核对测试条件','补充了测试范围'].map(reason=>correct(db,day,1,revised,reason,new Date('2026-05-02T03:00:00Z'))));
  assert.deepEqual(changes.sort(),[false,true]);
  assert.equal(await correct(db,day,1,{...body,title:'过期的更正'},'编辑冲突',new Date('2026-05-03T00:00Z')),false);
  assert.equal(await correct(db,day,2,revised,'相同内容',new Date('2026-05-03T00:00Z')),false);
  const versions=await db.prepare("SELECT revision,json_extract(body,'$.title') AS title FROM editions WHERE day=? ORDER BY revision").bind(day).all();
  assert.deepEqual(versions.results,[{revision:1,title:draft().title},{revision:2,title:'修订后的模型工具清单'}]);
  assert.equal((await publish(...job(db,day))).outcome,'exists');
  assert.equal((await publish(...job(db,'2026-04-30',8))).outcome,'published');
  const current=await latest(db);
  assert.equal(current.day,day);
  assert.equal(current.number,number);
  assert.equal(current.published,published);
  assert.equal(current.revision,2);
  assert.equal(current.body.title,'修订后的模型工具清单');
  assert.equal(current.modified,'2026-05-02T03:00:00.000Z');
  assert.deepEqual((await archive(db)).map(x=>[x.day,x.number]),[[day,2],['2026-04-30',3],['2026-04-01',1]]);
});

test('recent links and repeated events are skipped while fresh reports remain eligible',()=>{
  const candidate={url:'https://openai.com/index/a',title:'New AI model for video',source:'OpenAI'};
  const another={...candidate,url:'https://openai.com/index/b',title:'Video AI model launches in Europe'};
  const history=[{url:candidate.url,originalTitle:'Other title',day:'2026-04-24'},
    {url:'https://openai.com/index/c',originalTitle:'New AI model for video!',day:'2026-04-27'}];
  const same={...candidate,url:'https://openai.com/index/d'};
  assert.deepEqual(selectCandidates([candidate,same,another],history,'2026-05-01').map(c=>c.url),['https://openai.com/index/b']);
  assert.deepEqual(selectCandidates([candidate,same,another],history,'2026-05-03').map(c=>c.url),['https://openai.com/index/d','https://openai.com/index/b']);
});

test('a skipped week does not reopen a URL until seven other issues have appeared',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  await publish(...job(db,'2026-04-01'));
  const repeat=async day=>{
    const args=job(db,day);
    const feed=await (await args[2].readers.OpenAI()).text();
    args[2].readers.OpenAI=async()=>new Response(feed.replace(/tool-\d{4}-\d\d-\d\d/,'tool-2026-03-31'));
    return (await publish(...args)).outcome;
  };
  assert.equal(await repeat('2026-04-09'),'empty');
  for(const day of [10,11,12,13,14,15]) assert.equal((await publish(...job(db,'2026-04-'+day))).outcome,'published');
  assert.equal(await repeat('2026-04-16'),'empty');
  await publish(...job(db,'2026-04-17'));
  assert.equal(await repeat('2026-04-18'),'published');
});

test('a full-length correction stays one atomic statement and preserves quotes',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const day='2026-05-20';
  await publish(...job(db,day,8));
  const {body}=await latest(db);
  const quoted="开发者的 '测试'); SELECT '原文";
  for(const item of body.groups.flatMap(g=>g.stories)){
    item.text=quoted+'新'.repeat(860);
    item.note='观'.repeat(500);
  }
  assert.equal(await correct(db,day,1,body,"补充 '引文'",new Date('2026-05-21T00:00Z')),true);
  const updated=await latest(db);
  assert.equal(updated.revision,2);
  assert.equal(updated.correction,"补充 '引文'");
  assert.equal(updated.body.groups[1].stories[6].text,quoted+'新'.repeat(860));
});

test('a database refusing the next issue leaves its predecessor readable',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  await publish(...job(db,'2026-04-26'));
  await db.exec("CREATE TRIGGER deny_publish BEFORE INSERT ON editions BEGIN SELECT RAISE(ABORT,'read only'); END;");
  assert.equal((await publish(...job(db,'2026-04-27'))).outcome,'failed');
  assert.equal((await latest(db)).day,'2026-04-26');
});

test('the scheduled handler uses the event window, accepts object responses and never exposes a web handler',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const [scheduled,env,inputs]=job(db,'2026-02-01');
  env.AI.run=async(_model,input)=>({response:answer(draft(),input)});
  assert.equal((await publish(scheduled,env,inputs)).outcome,'published');
  const worker=(await import('../daily/publisher.ts')).default;
  assert.equal(worker.fetch,undefined);
  await worker.scheduled({scheduledTime:scheduled},env);
  const current=await latest(db);
  assert.equal(current.day,'2026-02-01');
  assert.equal(current.published,'2026-02-01T00:02:30.000Z');
});
