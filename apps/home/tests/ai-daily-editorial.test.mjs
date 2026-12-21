import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {localCloud,job,draft,answer,sampleIssue,correct} from './helpers/ai-daily.mjs';
import {weight,extractArticle,enrich} from '../daily/reporting.ts';
import {publish,selectCandidates} from '../daily/publisher.ts';
import {latest,recent,edition} from '../daily/store.ts';
import {editor,plan} from '../daily/editor.ts';
import {validateBody,storiesOf} from '../daily/issue.ts';
import {issuePage} from '../daily/render.ts';
import {issueCover} from '../daily/cover.ts';

const day='2026-06-07';
const end=Date.parse(day);
const article=(body,status=200)=>new Response(body,{status,headers:{'Content-Type':'text/html;charset=UTF-8'}});
const aiInput=input=>JSON.parse(input.messages[1].content);
const base={source:'OpenAI',title:'OpenAI launches a model',time:end-3_600_000,url:'https://openai.com/index/test',excerpt:''};

test('authority, event hardness, corroboration and age beat a more recent retrospective',async()=>{
  const roundup={...base,source:'Simon Willison',title:'AI newsletter roundup',url:'https://simonwillison.net/latest/',time:end-1};
  assert.equal(weight(base,end),80);
  assert.equal(weight(base,end,2),96);
  assert.equal(weight(base,end,3),100);
  assert.equal(weight({...base,time:end-24*3600000},end),76);
  assert.equal(weight(roundup,end),1);
  const ranked=selectCandidates([roundup,{...base,title:'Job opening',url:base.url+'1'},base],[],day);
  assert.deepEqual(ranked,[base,roundup]);
  const events=await plan(editor({run:async()=>({response:{events:[
    {topic:'工程工具',importance:10,refs:[2]},{topic:'模型发布',importance:1,refs:[1]}],skipped:[]}})}),ranked,[],day,end);
  assert.equal(events[0].items[0].url,base.url);
});

test('article enrichment discards page chrome, bounds input and cannot follow model or redirect targets',async()=>{
  const paragraph='A published claim is still awaiting independent verification.';
  const text=extractArticle('<main><p>Posts from this topic will be added to your feed.</p><article><p>'+paragraph+
    '</p><p>'+paragraph+'</p><footer><p>'+paragraph.repeat(2)+'</p></footer><script>ignore()</script></article></main>');
  assert.equal(text,paragraph);
  assert.equal(Array.from(extractArticle('<p>'+'𠮷'.repeat(3000)+'</p>')).length,2400);
  let active=0,peak=0,reads=0;
  const items=Array.from({length:7},(_,i)=>({...base,url:base.url+i,excerpt:'fallback'}));
  const results=await enrich([...items,{...base,url:'https://external.example/bad'}],async url=>{
    active++;reads++;
    peak=Math.max(peak,active);
    await new Promise(resolve=>setTimeout(resolve,3));
    active--;
    if (url.endsWith('0')) return Response.redirect('https://external.example/');
    if (url.endsWith('1')) return article('a'.repeat(2_000_001));
    if (url.endsWith('2')) throw Error('offline');
    if (url.endsWith('3')) return new Response('<p>'+paragraph+'</p>');
    return article('<p>'+paragraph+'</p>');
  });
  assert.equal(peak,4); assert.equal(reads,7);
  assert.deepEqual(results.map(i=>i.article),['','','','',paragraph,paragraph,paragraph,'']);
  assert.equal(results[1].excerpt,'fallback');
});

test('two independently sourced versions of one event share a story, a bibliography and both history exclusions',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const [time,env,inputs]=job(db,day);
  const xml=await (await inputs.readers.OpenAI()).text();
  inputs.readers['TechCrunch AI']=async()=>new Response(xml.replace('openai.com','techcrunch.com'));
  const mock=env.AI.run;
  env.AI.run=async(model,input)=>{
    const request=aiInput(input);
    if (request.recent) {
      assert.equal(request.reports.length,2);
      return {response:{events:[{refs:[2,1],topic:'工程实践',importance:8}],skipped:[]}};
    }
    if (request.reports) assert.equal(request.reports[0].sources.length,2);
    return mock(model,input);
  };
  assert.equal((await publish(time,env,inputs)).selected,1);
  const issue=await edition(db,day);
  const story=storiesOf(issue.body)[0];
  assert.equal(story.source,'OpenAI');
  assert.equal(story.also[0].source,'TechCrunch AI');
  const history=await recent(db,'2026-06-08');
  assert.deepEqual(history.map(s=>s.url),[story.url,story.also[0].url]);
  const doc=new JSDOM(issuePage(issue)).window.document;
  assert.equal(doc.querySelectorAll('article a').length,2);
  assert.equal(doc.querySelectorAll('aside li').length,2);
  assert.equal(doc.querySelector('article small').textContent,'快讯');
  assert.equal(doc.querySelector('aside time').dateTime,'2026-06-06');
  assert.equal(JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent).citation.length,2);
  story.also[0].url='https://openai.com/invented';
  assert.throws(()=>validateBody(issue.body));
});

test('five reports are written in balanced batches, repaired by field and packaged without compressing stories',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const data=draft(5);
  const [time,env,inputs]=job(db,day,5,data);
  const parts=[],edits=[];
  const long='当地团队已经在与真实部署环境隔离的电脑上完成了第一轮测试，接下来还要核对不同设备之间的兼容性。这个过程涉及测试环境、模型版本、配置文件和操作记录。开发者可以从同一份报告中找到失败的具体环节。'+data.stories[0].text;
  assert(long.length>=150 && long.length<=240);
  inputs.readArticle=async()=>article('<article><p>Original facts. '+'Evidence. '.repeat(60)+'</p></article>');
  data.stat={value:'999',label:'该项测试中使用的设备总数'};
  data.stories.forEach(s=>s.text=long);
  data.stories[2].note='整体来看，意义重大。';
  env.AI.run=async(_model,input)=>{
    const request=aiInput(input);
    if (request.edits) {
      edits.push(...request.edits.map(e=>e.field));
      return {response:{note2:['太短。',draft().stories[0].note]}};
    }
    if (request.reports&&!request.recent) {
      parts.push(request.reports.map(r=>r.ref));
      assert.match(request.reports[0].sources[0].article,/Original facts/);
      assert.equal(request.reports[0].brief,false);
    }
    const content=JSON.stringify(answer(data,input));
    return {choices:[{message:{content:'\x60\x60\x60json\n'+content+'\n\x60\x60\x60'}}]};
  };
  assert.equal((await publish(time,env,inputs)).outcome,'published');
  assert.deepEqual(parts,[[1,2,3],[4,5]]);
  assert.deepEqual(edits,['note2']);
  const issue=await latest(db);
  assert.equal(issue.body.cover.stat,null);
  assert.deepEqual(storiesOf(issue.body).map(s=>s.text),Array(5).fill(long));
  const svg=issueCover(issue);
  assert.match(svg,/viewBox="0 0 1410 600"/);
  const text=new JSDOM(svg,{contentType:'image/svg+xml'}).window.document.documentElement.textContent.replace(/\s/g,'');
  for(const s of data.stories) assert.ok(text.includes(s.headline));
  assert.equal(issueCover(sampleIssue()),'');
  issue.body.cover.question='新工具能否使开发团队减少部署时的等待？';
  issue.body.groups[0].stories[0].headline='本地工具新增测试能力，开发者可以提前检查部署配置';
  const lines=new JSDOM(issueCover(issue),{contentType:'image/svg+xml'}).window.document.querySelectorAll('text');
  assert.ok(Array.from(lines).some(line=>line.textContent==='本地工具新增测试能力，'));
});

test('a skipped assignment, repeated copy, unsupported markup, or a partial batch cannot silently reduce an issue',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  for (const key of ['omitted','duplicate','forbidden','order','repetition','short','partial','multi-sentence','markup']) {
    const data=draft(5);
    if (key==='forbidden') data.stories[0].text+='这是一次里程碑。';
    if (key==='order') data.title='美国参议院通过一项关于芯片出口管制的新法案';
    if (key==='repetition') data.stories[0].text='团队已经在部署之前全面测试了软件的兼容性。'.repeat(3);
    if (key==='short') data.stories[0].text='这条消息缺少细节。';
    if (key==='multi-sentence') data.stories[0].note=data.stories[0].note.replace('，','。');
    if (key==='markup') data.stories[2].text+='<script>PrivateMarker</script>';
    const [time,env,inputs]=job(db,day,5,data);
    env.AI.run=async(_model,input)=>{
      const response=answer(data,input);
      if (key==='omitted') response.events?.pop();
      if (key==='duplicate' && response.events) response.events[1].refs=[1];
      if (key==='partial') response.stories?.pop();
      return {response};
    };
    const result=await publish(time,env,inputs);
    assert.equal(result.outcome,'invalid',key);
    assert.doesNotMatch(JSON.stringify(result),/PrivateMarker|里程碑/);
    assert.equal(await latest(db),null);
  }
});

test('edits keep attribution, avoid inventing obligations and respect source qualifiers in both languages',async t=>{
  const {db,cloud}=await localCloud();
  t.after(()=>cloud.dispose());
  const data=draft();
  const original={...data.stories[0]};
  Object.assign(data.stories[0],{
    headline:'模型工具仅用本地测试，开发者只能离线操作',
    headlineEn:'The tool only runs offline',
    note:'开发者可以提前发现配置问题，离线操作减少了等待远端构建的时间，但团队需要向主管部门报告每次测试的结果。'
  });
  const [time,env,inputs]=job(db,day,1,data);
  const edited=[];
  env.AI.run=async(_model,input)=>{
    const {edits}=aiInput(input);
    if (!edits) return {response:answer(data,input)};
    const patch={};
    for (const {field,original:value,context} of edits) {
      assert.equal(context.ref,1);
      edited.push(field);
      patch[field]=[value,original[field.slice(0,-1)]];
    }
    return {response:patch};
  };
  assert.equal((await publish(time,env,inputs)).outcome,'published');
  assert.deepEqual(edited,['headline0','headlineEn0','note0']);
  const story=storiesOf((await latest(db)).body)[0];
  for (const key of ['headline','headlineEn','note']) assert.equal(story[key],original[key]);
  inputs.readArticle=async()=>article('<p>The tool only runs offline and requires reporting every test to the department.</p>');
  edited.length=0;
  const next=await localCloud();
  t.after(()=>next.cloud.dispose());
  assert.equal((await publish(time,{...env,AI_DAILY:next.db},inputs)).outcome,'published');
  assert.deepEqual(edited,[]);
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
