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
    title:'开发者获得新的模型工具',titleEn:'New model tools for developers',
    summary:'新的工具支持本地测试。',summaryEn:'The tools support local testing.',
    intro:'这一期关注开发工具的变化。',closing:'下一步关注兼容性测试。',
    stories:Array.from({length:size},(_,index)=>({
      ref:index+1,topic:index?'工程实践':'模型动态',headline:'模型工具'+index,
      headlineEn:'Model tooling '+index,text:'工具支持本地测试。',note:'开发者可以提前发现问题。'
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

export function job(db,day,size=1,data=draft(size)) {
  const scheduled=Date.parse(day+'T00:00:00Z');
  const prior=new Date(scheduled-86_400_000).toISOString().slice(0,10);
  return [scheduled,{AI_DAILY:db, AI:{run:async()=>({response:JSON.stringify(data)})}},
    {readers:sources(prior,size),now:()=>new Date(scheduled+150_000)}];
}

export function sampleIssue(){
  const data=draft();
  data.title='模型更新 </script> & 开发工具';
  const body=compose({response:data},[{title:'Model news',source:'OpenAI',url:'https://openai.com/index/tool'}]);
  return {day:'2026-02-08',revision:2,number:12,correction:'已更正',body,older:null,newer:null,
    published:'2026-02-08T00:09:03.000Z',modified:'2026-02-08T04:00:00.000Z'};
}

export async function correct(db,...args) {
  const statement=correctionStatement(...args);
  const result=await db.prepare(statement).all();
  return result.results.length===1;
}
