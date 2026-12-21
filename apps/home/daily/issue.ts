import {articleUrl} from './catalog.ts';
import type {Candidate} from './sources.ts';

type Language='zh'|'en'|'any';
type Reason='zh'|'en'|'copy'|'record'|'count'|'extra'|'placeholder'|'reference'|'duplicate'|'json'|'format'|'length'|'style'|'order';

// Only application-defined paths and codes can enter a run report. In particular,
// a JSON parse error may include the input, and unexpected keys are untrusted.
export class InvalidIssue extends Error {
  readonly field:string;
  readonly reason:Reason;
  constructor(field:string,reason:Reason) {
    super('Invalid edition field');
    this.field=field;
    this.reason=reason;
  }
}
export function validationFailure(error:unknown) {
  if (error instanceof InvalidIssue) return {field:error.field,reason:error.reason};
  return {field:'response',reason:error instanceof SyntaxError?'json':'format'};
}

export function line(value:unknown,limit:number,lang:Language='zh',field='copy') {
  if (typeof value!=='string' || !value.trim() || value.length>limit ||
      /[\p{Cc}\p{Cf}\p{Cs}]/u.test(value)) throw new InvalidIssue(field,'copy');
  if (lang==='zh' && !/\p{Script=Han}/u.test(value)) throw new InvalidIssue(field,'zh');
  if (lang==='en' && (!/[a-z]/i.test(value) || /\p{Script=Han}/u.test(value))) throw new InvalidIssue(field,'en');
  return value.trim();
}
export function object(value:unknown,field='response'):Record<string,unknown> {
  if (!value || typeof value!=='object' || Array.isArray(value)) throw new InvalidIssue(field,'record');
  return value as Record<string,unknown>;
}
function list(value:unknown):unknown[] {
  if (!Array.isArray(value) || !value.length || value.length>8) throw new InvalidIssue('stories','count');
  return value;
}
const leadKeys=['title','titleEn','summary','summaryEn','intro','closing','stories'];
const storyKeys=['ref','topic','headline','headlineEn','text','note'];
const placeholders=new Set([...leadKeys,...storyKeys,'refs','events','skipped','importance','topics','question','stat','label','value']);

// This contract belongs to model drafts. It must not invalidate stored issues.
export function checkDraftFields(record:Record<string,unknown>,path:string,allowed:string[]) {
  for (const [key,copy] of Object.entries(record)) {
    if (!allowed.includes(key)) throw new InvalidIssue(path,'extra');
    // A field name already fails the Han requirement, but can look like English.
    if (key.endsWith('En') && typeof copy==='string' && placeholders.has(copy.trim())) {
      throw new InvalidIssue(path==='response'?key:path+'.'+key,'placeholder');
    }
  }
}

function introduction(d:Record<string,unknown>) {
  return {
    title:line(d.title,120,'zh','title'),titleEn:line(d.titleEn,200,'en','titleEn'),
    summary:line(d.summary,320,'zh','summary'),summaryEn:line(d.summaryEn,560,'en','summaryEn'),
    intro:line(d.intro,700,'zh','intro'),closing:line(d.closing,600,'zh','closing')
  };
}
function citation(s:Record<string,unknown>) {
  const source=line(s.source,80,'any');
  const url=articleUrl(source,line(s.url,2048,'any'));
  if (!url || url!==s.url) throw Error('Invalid source');
  const published=s.published;
  if (published!==undefined && (typeof published!=='string' || new Date(published).toISOString()!==published)) throw Error('Invalid source date');
  return {source,url,originalTitle:line(s.originalTitle,500,'any'),published};
}
function story(value:unknown,path='story') {
  const s=object(value,path);
  const more=s.also===undefined?[]:s.also;
  if (!Array.isArray(more)||more.length>2) throw new InvalidIssue(path+'.also','count');
  if (s.brief!==undefined && typeof s.brief!=='boolean') throw new InvalidIssue(path+'.brief','format');
  // Preserve the serialized shape of historical rows. Correction identity
  // compares the normalized body to the previously stored JSON.
  return {...citation(s),also:s.also===undefined?undefined:more.map(value=>citation(object(value))),brief:s.brief,
    headline:line(s.headline,160,'zh',path+'.headline'),
    headlineEn:line(s.headlineEn,240,'en',path+'.headlineEn'),
    text:line(s.text,900,'zh',path+'.text'),note:line(s.note,500,'zh',path+'.note')};
}

function readCover(value:unknown) {
  const cover=object(value,'cover');
  if (!Array.isArray(cover.topics) || cover.topics.length<3 || cover.topics.length>4) throw new InvalidIssue('topics','count');
  const stat=cover.stat==null ? null : object(cover.stat,'stat');
  return {question:line(cover.question,30,'zh','question'),topics:cover.topics.map(t=>line(t,10,'any','topics')),
    stat:stat?{value:line(stat.value,8,'any','stat.value'),label:line(stat.label,24,'zh','stat.label')}:null};
}

type Group={label:string;stories:ReturnType<typeof story>[]};
export function validateBody(input:unknown) {
  const d=object(input);
  if (d.version!==1) throw Error('Unsupported edition');
  const groups=list(d.groups).map(g=>{
    const group=object(g);
    return {label:line(group.label,32),stories:list(group.stories).map(s=>story(s))};
  });
  const stories=groups.flatMap(g=>g.stories);
  if (stories.length>8) throw new InvalidIssue('stories','count');
  const urls=stories.flatMap(s=>[s.url,...(s.also??[]).map(a=>a.url)]);
  if (new Set(urls).size!==urls.length ||
      new Set(stories.map(s=>s.headline)).size!==stories.length ||
      new Set(groups.map(g=>g.label)).size!==groups.length) throw new InvalidIssue('stories','duplicate');
  return {version:1,...introduction(d),groups,...(d.cover===undefined?{}:{cover:readCover(d.cover)})};
}
export type Body=ReturnType<typeof validateBody>;
export const storiesOf=(body:Body)=>body.groups.flatMap(g=>g.stories);

// A model chooses a numbered input. It cannot set a source label or link, even via an extra property.
function attribution({source,url,title,time}:Candidate) {
  return {source,url,originalTitle:title,published:new Date(time).toISOString()};
}

export function compose(result:unknown,inputs:{items:Candidate[];brief:boolean}[],cover?:unknown) {
  const response=object(result).response;
  const d=object(typeof response==='string'?JSON.parse(response):response);
  if (Array.isArray(d.stories) && d.stories.length===0) return null;
  checkDraftFields(d,'response',leadKeys);
  const groups:Group[]=[];
  for (const [index,value] of list(d.stories).entries()) {
    const path='stories['+index+']';
    const s=object(value,path);
    checkDraftFields(s,path,storyKeys);
    if (typeof s.ref!=='number' || !Number.isInteger(s.ref)) throw new InvalidIssue(path+'.ref','reference');
    const input=inputs[s.ref-1]?.items;
    if (!input?.length) throw new InvalidIssue(path+'.ref','reference');
    const label=line(s.topic,32,'zh',path+'.topic');
    let group=groups.find(g=>g.label===label);
    if (!group) {group={label,stories:[]};groups.push(group);}
    group.stories.push(story({...s,...attribution(input[0]),also:input.slice(1).map(attribution),brief:inputs[s.ref-1].brief},path));
  }
  return validateBody({version:1,...introduction(d),groups,cover});
}
