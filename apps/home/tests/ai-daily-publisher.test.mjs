// Cloudflare's real Cron delivery, account limits and editorial quality require an authorized live run.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localCloud,draft,job} from './helpers/ai-daily.mjs';
import {publish, selectCandidates} from '../daily/publisher.ts';
import {correct} from './helpers/ai-daily.mjs';
import {archive, edition, latest} from '../daily/store.ts';



test('only a complete, attributed edition can advance publication',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const first=job(db,'2026-04-01');
  assert.equal((await publish(...first)).outcome,'published');
  for (const [name,edit] of [
    ['missing citation',d=>d.stories[0].ref=4],
    ['no English',d=>d.summaryEn=''],
    ['wrong language',d=>d.summaryEn='中文摘要'],
    ['invented link',d=>d.stories[0].url='https://other.example'],
    ['duplicated story',d=>d.stories.push(d.stories[0])],
    ['no story',d=>d.stories=[]],
    ['malformed item',d=>d.stories[0]=null]
  ]) {
    const d=draft();edit(d);
    assert.notEqual((await publish(...job(db,'2026-04-02',1,d))).outcome,'published',name);
  }
  assert.equal((await publish(...job(db,'2026-04-02',0))).outcome,'empty');
  assert.equal((await publish(...job(db,'2026-04-02',9))).outcome,'invalid');
  const outage=job(db,'2026-04-02');
  outage[1].AI.run=async()=>{throw Error('unavailable')};
  assert.equal((await publish(...outage)).outcome,'failed');
  const issue=await latest(db);
  assert.equal(issue.day,'2026-04-01');
  assert.equal(issue.body.groups[0].stories[0].url,'https://openai.com/index/tool-2026-03-31-0');
  assert.equal(issue.number,1);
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
  assert.deepEqual(selectCandidates([candidate,same,another],history,'2026-05-03').map(c=>c.url),['https://openai.com/index/a','https://openai.com/index/b']);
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
  env.AI.run=async()=>({response:draft()});
  assert.equal((await publish(scheduled,env,inputs)).outcome,'published');
  const worker=(await import('../daily/publisher.ts')).default;
  assert.equal(worker.fetch,undefined);
  await worker.scheduled({scheduledTime:scheduled},env);
  const current=await latest(db);
  assert.equal(current.day,'2026-02-01');
  assert.equal(current.published,'2026-02-01T00:02:30.000Z');
});
