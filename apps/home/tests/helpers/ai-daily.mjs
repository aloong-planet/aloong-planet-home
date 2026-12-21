import {correctionStatement} from '../../scripts/daily-correction.mjs';
import {compose} from '../../daily/issue.ts';
import {readFileSync} from 'node:fs';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';

export const migration = readFileSync(new URL('../../daily-migrations/0001_editions.sql',import.meta.url),'utf8');

export async function localCloud(options={}) {
  const cloud=new Miniflare(convertV4MiniflareOptions({
    modules:true, script:'export default {fetch(){return new Response("local")}}',
    compatibilityDate:'2026-11-02', d1Databases:['AI_DAILY'], ...options
  }));
  try {
    const db=await cloud.getD1Database('AI_DAILY');
    await db.exec(migration.replaceAll(/\s+/g,' ').replaceAll(';',';\n').trim());
    return {cloud,db};
  } catch(error) {await cloud.dispose(); throw error;}
}

export function draft(size=1) {
  return {
    title:'模型工具新增本地测试，开发者可以离线检查部署配置',titleEn:'New model tools for developers',
    summary:'新的模型工具支持本地测试。开发者可以在断网环境下逐项检查配置文件，确认模型版本是否匹配，再决定何时推送到线上。',summaryEn:'The tools support local testing.',
    intro:'模型工具把配置检查移到了开发者的电脑上。过去团队往往要先把配置推到测试环境，才能知道版本是否兼容。现在开发者可以在出差途中离线完成这一步，等有网络时再提交结果。',closing:'下一步要核对各个平台的兼容性测试清单，确认哪些配置检查在离线模式下仍需要访问远端服务。',
    topics:['开发工具','本地测试','部署配置'],question:'本地检查能发现哪些过去只在线上暴露的配置错误？',stat:null,
    stories:Array.from({length:size},(_,index)=>({
      ref:index+1,topic:index?'工程实践':'模型动态',headline:'模型工具'+index+'支持在本地离线测试部署配置',
      headlineEn:'Model tooling '+index,text:'模型工具支持本地测试。开发者可以在自己的电脑上检查模型的版本和部署配置是否兼容。测试结果会列出有问题的具体字段，修订后可以重新检查。',note:'开发者可以提前发现配置问题，离线操作减少了等待远端构建的时间，但实际服务的可用性仍需联网测试。'
    }))
  };
}

export function sources(day,size=1) {
  const reports=Array.from({length:size},(_,i)=>`<item><title>Model tooling ${day} part ${i}</title>
    <link>https://openai.com/index/tool-${day}-${i}?utm_source=news</link>
    <pubDate>${day}T12:00:00Z</pubDate><description>Local tests for AI models.</description></item>`);
  const empty=async()=>new Response('<feed></feed>');
  return {
    'OpenAI':async()=>new Response(`<rss><channel>${reports.join('')}</channel></rss>`),
    'Anthropic':async()=>new Response('offline',{status:503}),
    'Google AI':empty,'TechCrunch AI':empty,'The Verge AI':empty,'Simon Willison':empty
  };
}

export function answer(data,input) {
  const {reports,recent,edits}=JSON.parse(input.messages[1].content);
  const {stories,...lead}=data;
  if (recent) return {
    events:stories.map(s=>({topic:s?.topic??'模型动态',importance:6,refs:[s?.ref]})),
    skipped:reports.filter(r=>!stories.some(s=>s?.ref===r.ref)).map(r=>r.ref)
  };
  if (edits) return Object.fromEntries(edits.map(e=>[e.field,e.original]));
  if (!reports) return lead;
  return {stories:reports.map(({ref})=>{
    const {topic,...story}=stories[ref-1];
    return story;
  })};
}

export function job(db,day,size=1,data=draft(size)) {
  const scheduled=Date.parse(day+'T00:00:00Z');
  const prior=new Date(scheduled-86_400_000).toISOString().slice(0,10);
  return [scheduled,{AI_DAILY:db, AI:{run:async(_model,input)=>({response:JSON.stringify(answer(data,input))})}},
    {readers:sources(prior,size),readArticle:async()=>new Response('Unavailable',{status:503}),now:()=>new Date(scheduled+150_000)}];
}

export function sampleIssue(){
  const {topics,question,stat,...data}=draft();
  data.summary='新的工具支持本地测试。';
  data.title='模型更新 </script> & 开发工具';
  const body=compose({response:data},[{brief:false,items:[{title:'Model news',source:'OpenAI',url:'https://openai.com/index/tool',time:Date.parse('2026-02-07')}]}]);
  return {day:'2026-02-08',revision:2,number:12,correction:'已更正',body,older:null,newer:null,
    published:'2026-02-08T00:09:03.000Z',modified:'2026-02-08T04:00:00.000Z'};
}

export async function correct(db,...args) {
  const statement=correctionStatement(...args);
  const result=await db.prepare(statement).all();
  return result.results.length===1;
}
