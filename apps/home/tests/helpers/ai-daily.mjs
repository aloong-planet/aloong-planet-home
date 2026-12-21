import {correctionStatement} from '../../scripts/daily-correction.mjs';
import {validateBody} from '../../daily/issue.ts';
import {createHmac,randomBytes} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';

const dir=new URL('../../daily-migrations/',import.meta.url);
const migration=readdirSync(dir).filter(f=>f.endsWith('.sql')).sort()
  .map(f=>readFileSync(new URL(f,dir),'utf8')).join('\n');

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

export function bodyFor(day,size=1,data=draft(size)){
  const {topics,question,stat,stories,...intro}=data;
  const groups=[];
  for (const [i,{ref,topic,...copy}] of stories.entries()){
    let group=groups.find(g=>g.label===topic);
    if (!group) groups.push(group={label:topic,stories:[]});
    group.stories.push({...copy,source:'OpenAI',originalTitle:'Model tooling '+i,
      published:day+'T00:00:00.000Z',url:'https://openai.com/index/tool-'+day+'-'+i});
  }
  return validateBody({version:1,...intro,cover:{topics,question,stat},groups});
}

// Seed legacy data without the signed API, including hostile text and old revisions.
export async function release(db,day,body,now) {
  const at=now.toISOString();
  const result=await db.prepare(`INSERT INTO editions
    SELECT ?1,1,coalesce((SELECT max(number) FROM editions),0)+1,?2,?2,'',?3
    WHERE NOT EXISTS (SELECT 1 FROM editions WHERE day=?1)`)
    .bind(day,at,JSON.stringify(validateBody(body))).run();
  return result.meta.changes===1;
}

export function seed(db,day,size) {
  return release(db,day,bodyFor(day,size),new Date(day+'T00:00:00Z'));
}

export const secret=randomBytes(32).toString('hex');
export const endpoint='https://aloongplanet.com/api/ai-daily/publish';
export function signed(job,{time=Date.now(),key=secret}={}) {
  const body=JSON.stringify(job);
  const signature=createHmac('sha256',key).update('POST\n/api/ai-daily/publish\n'+time+'\n'+body).digest('hex');
  return {method:'POST',headers:{'content-type':'application/json','x-sent-at':String(time),'x-signature':signature},body};
}

export function sampleIssue(){
  const body=bodyFor('2026-02-08');
  delete body.cover;
  body.title='模型更新 </script> & 开发工具';
  body.summary='新的工具支持本地测试。';
  return {day:'2026-02-08',revision:2,number:12,correction:'已更正',body,older:null,newer:null,
    published:'2026-02-08T00:09:03.000Z',modified:'2026-02-08T04:00:00.000Z'};
}

export async function correct(db,...args) {
  const statement=correctionStatement(...args);
  const result=await db.prepare(statement).all();
  return result.results.length===1;
}
