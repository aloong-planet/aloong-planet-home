import {articleUrl} from './catalog.ts';

type Language='zh'|'en'|'any';
type Reason='zh'|'en'|'copy'|'record'|'count'|'duplicate'|'format';

export class InvalidIssue extends Error {
  readonly field:string;
  readonly reason:Reason;
  constructor(field:string,reason:Reason) {
    super('Invalid edition field');
    this.field=field;
    this.reason=reason;
  }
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
