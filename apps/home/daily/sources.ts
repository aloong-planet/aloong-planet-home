import {decodeHTML} from 'entities';
import {SaxesParser} from 'saxes';
import {articleUrl, feeds, type Source} from './catalog.ts';

export interface Candidate {source: Source; title: string; url: string; excerpt: string; time: number}
const DAY = 86_400_000;
export function windowFor(end: number) {
  return {day: new Date(end + 8*3_600_000).toISOString().slice(0,10), start:end-DAY, end};
}
type Window = ReturnType<typeof windowFor>;
type Report = {title:string; link:string; published:string; excerpt:string; updated?:string};
const clean = (s:string, max:number) => Array.from(decodeHTML(s).replace(/<[^<>]*>/g,' ')
  .replace(/[\p{Cc}\p{Cf}\s]+/gu,' ').trim()).slice(0,max).join('');

function newsListing(input:string, emit:(r:Report)=>void) {
  // A listing row carries the headline and a separate date. Its other links may lead to a category.
  for (const [block] of input.matchAll(/<(?:li|article)\b[^>]*>[\s\S]*?<\/(?:li|article)>/gi)) {
    const when=block.match(/<time\b[^>]*>([^<]+)<\/time>/i)?.[1];
    const article=[...block.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)]
      .find(a=>/<h[23]\b/i.test(a[2]));
    if (when && article) emit({title:article[2].split('</h')[0], link:article[1],
      published:when.trim()+' 00:00:00 GMT',excerpt:block.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1] || ''});
  }
  // The news page has no feed envelope that would identify a healthy but empty list.
  return false;
}

function syndication(input:string, emit:(r:Report)=>void) {
  const parser=new SaxesParser();
  const fields:Record<string,keyof Report> = {title:'title', link:'link', pubDate:'published',
    published:'published',updated:'updated',description:'excerpt',summary:'excerpt',content:'excerpt'};
  let record:Report|undefined;
  let depth=0, field:keyof Report|undefined;
  let root='', level=0, seenChannel=false, inChannel=false, entries=0;
  parser.on('doctype',()=>{throw new Error('Unsupported feed declaration')});
  parser.on('opentag',({name,attributes})=>{
    level++;
    if (level===1) root=name;
    if (level===2 && root==='rss' && name==='channel') seenChannel=inChannel=true;
    if (!record) {
      if ((inChannel && level===3 && name==='item') || (root==='feed' && level===2 && name==='entry')) {
        entries++;
        record={title:'', link:'', excerpt:'', published:''};
        depth=1;
      }
      return;
    }
    if (++depth!==2) return;
    field=Object.hasOwn(fields,name)?fields[name]:undefined;
    if (field==='link' && attributes.href) {
      if (!attributes.rel || attributes.rel==='alternate') record.link=attributes.href;
      field=undefined;
    }
    if (field==='excerpt' && record.excerpt) field=undefined;
  });
  const take=(s:string)=>{
    if (record && field) record[field]=((record[field]||'')+s).slice(0,6000).replace(/[\uD800-\uDBFF]$/,'');
  };
  parser.on('text',take);
  parser.on('cdata',take);
  parser.on('closetag',()=>{
    if (level===2) inChannel=false;
    level--;
    if (!record) return;
    if (--depth===1) field=undefined;
    if (depth===0) { emit(record); record=undefined; }
  });
  parser.write(input).close();
  return (seenChannel || root==='feed') && entries===0;
}

export function parseFeed(source:Source,input:string,window:Window) {
  const found=new Map<string,Candidate>();
  let parsed=false;
  const read=source==='Anthropic'?newsListing:syndication;
  const emptyChannel=read(input,r=>{
    const time=Date.parse(r.published || r.updated || '');
    const url=articleUrl(source,r.link.trim());
    if (!url || !Number.isFinite(time) || !r.title.trim()) return;
    parsed=true;
    if (time<window.start || time>=window.end || found.has(url)) return;
    const title=clean(r.title,240);
    if (title) found.set(url,{title,url,time,source,excerpt:clean(r.excerpt,600)});
  });
  if (!parsed && !emptyChannel) throw new Error('Unrecognized feed');
  return [...found.values()].sort((a,b)=>b.time-a.time);
}

const sources=Object.keys(feeds) as Source[];
export type Readers=Record<Source,()=>Promise<Response>>;
export const publicFeeds:Readers=Object.fromEntries(sources.map(source=>[source,()=>
  fetch(feeds[source],{redirect:'manual',signal:AbortSignal.timeout(12_000)})])) as Readers;

export async function bounded(response:Response) {
  const limit=2_000_000;
  if (!response.ok || !response.body || Number(response.headers.get('content-length'))>limit)
    throw new Error('Feed unavailable');
  const reader=response.body.getReader();
  const decoder=new TextDecoder();
  let bytes=0, text='';
  for (;;) {
    const {done,value}=await reader.read();
    if (done) return text+decoder.decode();
    if ((bytes+=value.byteLength)>limit) {await reader.cancel(); throw new Error('Oversize feed');}
    text+=decoder.decode(value,{stream:true});
  }
}

export async function collect(window:Window, readers:Readers) {
  const outcomes:Partial<Record<Source,number|'failed'>>={};
  const lists=await Promise.all(sources.map(async source=>{
    try {
      const items=parseFeed(source,await bounded(await readers[source]()),window);
      outcomes[source]=items.length;
      return items;
    } catch {
      outcomes[source]='failed';
      return [];
    }
  }));
  return {outcomes,candidates:lists.flat().sort((a,b)=>b.time-a.time)};
}
