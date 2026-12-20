import {articleUrl} from './catalog.ts';
import type {Candidate} from './sources.ts';

type Language='zh'|'en'|'any';
export function line(value:unknown,limit:number,lang:Language='zh') {
  if (typeof value!=='string' || !value.trim() || value.length>limit ||
      /[\p{Cc}\p{Cf}\p{Cs}]/u.test(value) || (lang==='zh' && !/\p{Script=Han}/u.test(value)) ||
      (lang==='en' && (!/[a-z]/i.test(value) || /\p{Script=Han}/u.test(value)))) throw Error('Invalid copy');
  return value.trim();
}
function object(value:unknown):Record<string,unknown> {
  if (!value || typeof value!=='object' || Array.isArray(value)) throw Error('Invalid record');
  return value as Record<string,unknown>;
}
function list(value:unknown):unknown[] {
  if (!Array.isArray(value) || !value.length || value.length>8) throw Error('Invalid story count');
  return value;
}

function introduction(d:Record<string,unknown>) {
  return {title:line(d.title,120),titleEn:line(d.titleEn,200,'en'),summary:line(d.summary,320),
    summaryEn:line(d.summaryEn,560,'en'),intro:line(d.intro,700),closing:line(d.closing,600)};
}
function story(value:unknown) {
  const s=object(value);
  const source=line(s.source,80,'any');
  const url=articleUrl(source,line(s.url,2048,'any'));
  if (!url || url!==s.url) throw Error('Invalid source');
  return {source,url,originalTitle:line(s.originalTitle,500,'any'),headline:line(s.headline,160),
    headlineEn:line(s.headlineEn,240,'en'),text:line(s.text,900),note:line(s.note,500)};
}

type Group={label:string;stories:ReturnType<typeof story>[]};
export function validateBody(input:unknown) {
  const d=object(input);
  if (d.version!==1) throw Error('Unsupported edition');
  const groups=list(d.groups).map(g=>{
    const group=object(g);
    return {label:line(group.label,32),stories:list(group.stories).map(story)};
  });
  const stories=groups.flatMap(g=>g.stories);
  if (stories.length>8 || new Set(stories.map(s=>s.url)).size!==stories.length ||
      new Set(stories.map(s=>s.headline)).size!==stories.length ||
      new Set(groups.map(g=>g.label)).size!==groups.length) throw Error('Inconsistent edition');
  return {version:1,...introduction(d),groups};
}
export type Body=ReturnType<typeof validateBody>;
export const storiesOf=(body:Body)=>body.groups.flatMap(g=>g.stories);

// A model chooses a numbered input. It cannot set a source label or link, even via an extra property.
export function compose(result:unknown,inputs:Candidate[]) {
  const response=object(result).response;
  const d=object(typeof response==='string'?JSON.parse(response):response);
  if (Array.isArray(d.stories) && d.stories.length===0) return null;
  const groups:Group[]=[];
  for (const value of list(d.stories)) {
    const s=object(value);
    if (typeof s.ref!=='number' || !Number.isInteger(s.ref) || 'url' in s || 'source' in s) throw Error('Invalid reference');
    const input=inputs[s.ref-1];
    if (!input) throw Error('Unknown reference');
    const label=line(s.topic,32);
    let group=groups.find(g=>g.label===label);
    if (!group) {group={label,stories:[]};groups.push(group);}
    group.stories.push(story({...s,source:input.source,url:input.url,originalTitle:input.title}));
  }
  return validateBody({version:1,...introduction(d),groups});
}
