import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localCloud,draft,seed,release,sampleIssue,correct,bodyFor,secret,signed,endpoint} from './helpers/ai-daily.mjs';
import {onRequest} from '../functions/api/ai-daily/publish.ts';
import {archive, edition, latest} from '../daily/store.ts';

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
  await seed(db,'2026-04-01');
  const day='2026-05-02';
  const outcomes=await Promise.all([seed(db,day,2),seed(db,day,2)]);
  assert.deepEqual(outcomes.sort(),[false,true]);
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
  assert.equal(await seed(db,day),false);
  assert.equal(await seed(db,'2026-04-30',8),true);
  const current=await latest(db);
  assert.equal(current.day,day);
  assert.equal(current.number,number);
  assert.equal(current.published,published);
  assert.equal(current.revision,2);
  assert.equal(current.body.title,'修订后的模型工具清单');
  assert.equal(current.modified,'2026-05-02T03:00:00.000Z');
  assert.deepEqual((await archive(db)).map(x=>[x.day,x.number]),[[day,2],['2026-04-30',3],['2026-04-01',1]]);
});

test('a full-length correction stays one atomic statement and preserves quotes',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const day='2026-05-20';
  await seed(db,day,8);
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

const day='2026-02-20';
const job=(seq=1,title='新工具发布')=>({day,seq,body:{...bodyFor(day),title}});
const send=(db,input,options={},url=endpoint,key=secret)=>onRequest({
  request:new Request(url,{...signed(input),...options}),env:{AI_DAILY:db,AI_DAILY_PUSH_KEY:key}
});

test('signed, recent, bounded deliveries at one origin only',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const data=job();
  for (const [request,status] of [
    [send(db,data,{},endpoint,''),404],
    [send(undefined,data),404],
    [send(db,data,{},endpoint+'?day='+day),404],
    [send(db,data,{},endpoint.replace('aloongplanet.com','preview.pages.dev')),404],
    [send(db,data,{method:'GET',body:undefined}),405],
    [send(db,data,{headers:{'content-type':'application/json'}}),401],
    [send(db,data,{body:JSON.stringify(job(2))}),401],
    [send(db,data,signed(data,{key:'wrong'})),401],
    [send(db,data,signed(data,{time:Date.now()-306000})),401],
    [send(db,data,signed(data,{time:Date.now()+306000})),401],
    [send(db,data,{headers:{'content-type':'text/plain'}}),415],
    [send(db,{...data,hidden:'甲'.repeat(33000)}),413],
  ]) {
    const response=await request;
    assert.equal(response.status,status);
    assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.equal(response.headers.get('X-Robots-Tag'),'noindex');
  }
  assert.equal(await latest(db),null);
});

test('invalid links, private fields and incomplete translations leave no partial publication',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  for(const patch of [
    d=>d.seq=0,d=>d.day='2026-02-29',d=>d.day='2999-01-01',d=>d.wechatReceipt={},
    d=>d.body.titleEn='titleEn',d=>d.body.groups[0].stories[0].url+='?access_token=hidden',
    d=>d.body.groups[0].stories[0].excerpt='secret',d=>d.body.summaryEn='摘要',
    d=>d.body.title='<img src=x>你好',d=>delete d.body.groups[0].stories[0].headlineEn,
    d=>d.body.groups[0].stories=[],d=>d.body.groups[0].stories[0].url='https://evil.org/news',
    d=>d.body.groups[0].stories[0].also=[{source:'evil.local',url:'https://evil.local/private',originalTitle:'test'}]
  ]){
    const data=job();
    patch(data);
    const res=await send(db,data);
    assert.equal(res.status,422,String(patch));
    assert.deepEqual(await res.json(),{error:'invalid'});
  }
  assert.equal(await latest(db),null);
  const data=job();
  data.body.groups[0].stories[0].also=[
    {source:'X AI',url:'https://x.com/test/status/12345',originalTitle:'post'},
    {source:'github.com',url:'https://github.com/example/project',originalTitle:'release'}
  ];
  assert.equal((await send(db,data)).status,201);
});

test('a new version preserves public identity and a late or conflicting retry cannot undo it',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  await seed(db,day);
  const old=await latest(db);
  const result=await (await send(db,job())).json();
  assert.equal(result.status,'updated');
  assert.equal(result.revision,2);
  assert.equal(result.published,old.published);
  assert.equal(result.number,old.number);
  assert.equal(result.path,'/ai-daily/'+day);
  assert.equal((await (await send(db,job())).json()).status,'duplicate');
  assert.equal((await (await send(db,job(3))).json()).status,'unchanged');
  assert.equal((await send(db,job(2,'迟到的稿件'))).status,409);
  assert.equal((await send(db,job(3,'冲突的稿件'))).status,409);
  assert.equal((await latest(db)).modified,result.modified);
  const results=await Promise.all([send(db,job(4,'较早')),send(db,job(5,'最终'))]);
  assert([200,409].includes(results[0].status));
  assert.equal(results[1].status,200);
  assert.equal((await latest(db)).body.title,'最终');
  assert.equal((await send(db,{...job(),day:'2026-01-01'})).status,201);
  assert.equal((await latest(db)).day,day);
});

test('failure to record a sequence rolls back the edition too',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  assert.equal((await send(db,job())).status,201);
  await db.prepare("CREATE TRIGGER fail BEFORE UPDATE ON daily_deliveries BEGIN SELECT RAISE(ABORT, 'fail'); END").run();
  assert.equal((await send(db,job(2,'第二版'))).status,503);
  assert.equal((await latest(db)).revision,1);
  assert.equal((await db.prepare('SELECT sequence FROM daily_deliveries').first()).sequence,1);
});
