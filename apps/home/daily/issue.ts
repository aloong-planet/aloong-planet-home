import {articleUrl} from './catalog.ts';
import type {Candidate} from './sources.ts';

type Language='zh'|'en'|'any';
type Reason='zh'|'en'|'copy'|'record'|'count'|'extra'|'placeholder'|'reference'|'duplicate'|'json'|'format';

// Only application-defined paths and codes can enter a run report. In particular,
// a JSON parse error may include the input, and unexpected keys are untrusted.
class InvalidIssue extends Error {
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
function object(value:unknown,field='response'):Record<string,unknown> {
  if (!value || typeof value!=='object' || Array.isArray(value)) throw new InvalidIssue(field,'record');
  return value as Record<string,unknown>;
}
function list(value:unknown):unknown[] {
  if (!Array.isArray(value) || !value.length || value.length>8) throw new InvalidIssue('stories','count');
  return value;
}
const leadKeys=['title','titleEn','summary','summaryEn','intro','closing','stories'];
const storyKeys=['ref','topic','headline','headlineEn','text','note'];
const placeholders=new Set([...leadKeys,...storyKeys]);

// This contract belongs to model drafts. It must not invalidate stored issues.
function checkDraftFields(record:Record<string,unknown>,path:string,allowed:string[]) {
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
function story(value:unknown,path='story') {
  const s=object(value,path);
  const source=line(s.source,80,'any');
  const url=articleUrl(source,line(s.url,2048,'any'));
  if (!url || url!==s.url) throw Error('Invalid source');
  return {source,url,originalTitle:line(s.originalTitle,500,'any'),
    headline:line(s.headline,160,'zh',path+'.headline'),
    headlineEn:line(s.headlineEn,240,'en',path+'.headlineEn'),
    text:line(s.text,900,'zh',path+'.text'),note:line(s.note,500,'zh',path+'.note')};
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
  if (new Set(stories.map(s=>s.url)).size!==stories.length ||
      new Set(stories.map(s=>s.headline)).size!==stories.length ||
      new Set(groups.map(g=>g.label)).size!==groups.length) throw new InvalidIssue('stories','duplicate');
  return {version:1,...introduction(d),groups};
}
export type Body=ReturnType<typeof validateBody>;
export const storiesOf=(body:Body)=>body.groups.flatMap(g=>g.stories);

// A model chooses a numbered input. It cannot set a source label or link, even via an extra property.
export function compose(result:unknown,inputs:Candidate[]) {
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
    const input=inputs[s.ref-1];
    if (!input) throw new InvalidIssue(path+'.ref','reference');
    const label=line(s.topic,32,'zh',path+'.topic');
    let group=groups.find(g=>g.label===label);
    if (!group) {group={label,stories:[]};groups.push(group);}
    group.stories.push(story({...s,source:input.source,url:input.url,originalTitle:input.title},path));
  }
  return validateBody({version:1,...introduction(d),groups});
}
