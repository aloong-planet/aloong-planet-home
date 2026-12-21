import {parse, type DefaultTreeAdapterTypes as Tree} from 'parse5';
import {articleUrl} from './catalog.ts';
import {bounded, type Candidate} from './sources.ts';

const core=/\b(?:openai|anthropic|deepmind|google\s*ai|meta\s*ai|xai|nvidia|deepseek|qwen|mistral|claude|opus|sonnet|gpt[-\d.]*|chatgpt|gemini|codex|sora|grok|llama|cursor|windsurf|devin|o[134](?:-?(?:mini|pro))?)\b|英伟达|谷歌\s*AI|深度求索|通义千问/iu;
const impact=/\b(?:pretrain(?:ing)?|restrict(?:s|ing|ed|ions?)?|safeguard|release[sd]?|launch(?:es|ed|ing)?|announc(?:e|es|ed|ing)|unveils?|open[-\s]?source|weights|funding|rais(?:e|es|ed)\s+\$|billion|acquir\w*|merger|antitrust|lawsuit|ban(?:s|ned|ning)?|chips?|gpus?|compute|datacenter|benchmark|reasoning|agentic|mcp|api|pricing|security|safety|research|models?|video|voice)\b|\$\d+(?:\.\d+)?\s*[bm]\b|预训练|限制|发布|推出|开源|融资|收购|算力|芯片|安全|治理|模型|智能体|基准/iu;
const debate=/\b(?:kneecap|competitor|rival|backlash|critic(?:s|ize|ism)?|whistleblower|controversy|warns?|warning|clash|dispute|fight|block(?:s|ing|ed)?)\b|质疑|争议|反击|竞争|举报|警告|封锁|抵制/iu;
const soft=/^(?:quoting|links?|note)\b|\b(?:advent\s+day|our\s+favorite|favorite\s+.*\s+things|gift\s+guide|installer\s+things|podcast|newsletter|roundup)\b/iu;
const authority={OpenAI:36,Anthropic:36,'Google AI':36,'TechCrunch AI':26,'The Verge AI':26,'Simon Willison':14};

export function weight({source,title,excerpt,time}:Candidate,end:number,channels=1) {
  const age=(end-time)/3_600_000;
  const score=authority[source]+(core.test(title)?22:core.test(excerpt)?12:0)
    +(impact.test(title)?16:impact.test(excerpt)?8:0)
    +(debate.test(title+' '+excerpt)?8:0)-(soft.test(title)?22:0)
    +Math.min(24,(channels-1)*16)+(age<=6?6:age<=12?4:age<=24?2:0);
  return Math.max(1,Math.min(100,score));
}

// Read visible paragraphs only. Prefer a publisher's article container over
// unrelated copy in the surrounding page. Never interpret scripts or load links.
const ignore=new Set(['head','script','style','noscript','template','svg','iframe','form','button','aside','nav','header','footer','dialog','figure']);
export function extractArticle(markup:string) {
  const blocks:[number,string][]=[];
  function visit(node:Tree.Node,priority:number,depth:number):string {
    if (depth>100) return '';
    if ('value' in node) return node.value;
    if (!('childNodes' in node)) return '';
    if ('tagName' in node) {
      if (ignore.has(node.tagName) || node.attrs.some(a=>a.name==='hidden' || (a.name==='aria-hidden' && a.value==='true'))) return '';
      const marker=node.attrs.filter(a=>a.name==='class'||a.name==='itemprop').map(a=>a.value).join(' ');
      if (/\b(entry-content|article-body|articleBody|post-content|post-body)\b/i.test(marker)) priority=3;
      else if (node.tagName==='article') priority=Math.max(priority,2);
      else if (node.tagName==='main') priority=Math.max(priority,1);
    }
    const contents=node.childNodes.map(child=>visit(child,priority,depth+1));
    if (!('tagName' in node)) return '';
    if (node.tagName==='p') {
      const text=contents.join('').replace(/[\p{Cc}\p{Cf}\s]+/gu,' ').trim();
      if (text.length>=25 && !/^(?:posts from this|sign up|subscribe|read more|all rights reserved|join us|by submitting|by signing up|you can follow)/i.test(text)) {
        blocks.push([priority,text]);
      }
      return '';
    }
    return contents.join('');
  }
  visit(parse(markup),0,0);
  const priority=blocks.reduce((p,[level])=>Math.max(p,level),0);
  const lines=new Set(blocks.filter(([level])=>level===priority).map(([,text])=>text));
  return Array.from([...lines].join(' ')).slice(0,2400).join('');
}

export type ReadArticle=(url:string)=>Promise<Response>;
export const readPublicArticle:ReadArticle=url=>fetch(url,{redirect:'manual',signal:AbortSignal.timeout(6000)});

export async function enrich(items:Candidate[],read:ReadArticle) {
  const result=items.map(item=>({...item,article:''}));
  const queue=[...result];
  async function worker() {
    for(let item=queue.shift();item;item=queue.shift()) {
      if (articleUrl(item.source,item.url)!==item.url) continue;
      try {
        const response=await read(item.url);
        if (!response.redirected && /^text\/html\b/i.test(response.headers.get('content-type')||'')) {
          item.article=extractArticle(await bounded(response));
        }
      } catch { /* Feed text is still available for a short bulletin. */ }
    }
  }
  await Promise.all(Array.from({length:Math.min(4,items.length)},worker));
  return result;
}
