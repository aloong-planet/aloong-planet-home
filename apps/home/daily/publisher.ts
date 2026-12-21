import {collect, publicFeeds, windowFor, type Readers, type Candidate} from './sources.ts';
import {editor,plan} from './editor.ts';
import {readPublicArticle,weight,type ReadArticle} from './reporting.ts';
import {packageIssue,research,writeStories} from './writing.ts';
import {compose,InvalidIssue,storiesOf,validationFailure} from './issue.ts';
import {edition, recent, release} from './store.ts';

interface Bindings {AI_DAILY:D1Database; AI:Ai}
type Inputs={readers:Readers;now:()=>Date;readArticle:ReadArticle};
type History=Awaited<ReturnType<typeof recent>>;

const eventKey=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
const since=(day:string)=>new Date(Date.parse(day)-5*86400000).toISOString().slice(0,10);

export function selectCandidates(items:Candidate[],history:History,day:string,end=Date.parse(day)) {
  const urls=new Set(history.map(h=>h.url));
  const titles=new Set(history.filter(h=>h.day>=since(day)).map(h=>eventKey(h.originalTitle)));
  const counts=new Map<string,number>();
  const seen=new Set<string>();
  return [...items].sort((a,b)=>weight(b,end)-weight(a,end)).filter(item=>{
    const key=eventKey(item.title);
    const used=counts.get(item.source)??0;
    if (!key || titles.has(key) || seen.has(item.source+':'+key) || urls.has(item.url) || used>=10) return false;
    if (/\b(is hiring|job opening|giveaway|nsfw|hentai|porn)\b/i.test(item.title+' '+item.excerpt)) return false;
    urls.add(item.url);
    seen.add(item.source+':'+key);
    counts.set(item.source,used+1);
    return true;
  }).slice(0,40);
}

async function generate(ai:Ai,candidates:Candidate[],history:History,day:string,end:number,read:ReadArticle,signal:AbortSignal) {
  const request=editor(ai,signal);
  const past=history.filter(h=>h.day>=since(day)).map(h=>({
    day:h.day,title:h.originalTitle,headline:h.headline,summary:h.text.slice(0,150)
  }));
  const events=await plan(request,candidates,past,day,end);
  if (!events.length) return null;
  signal.throwIfAborted();
  const reports=await research(events,read);
  const stories=await writeStories(request,reports,day);
  const {intro,cover}=await packageIssue(request,stories,reports,day);
  return compose({response:{...intro,stories}},events.map((e,i)=>({items:e.items,brief:reports[i].brief})),cover);
}

type Outcome='empty'|'published'|'exists'|'invalid'|'failed';
export async function publish(scheduled:number,env:Bindings,
  inputs:Inputs={readers:publicFeeds,readArticle:readPublicArticle,now:()=>new Date()}) {
  const db=env.AI_DAILY;
  const window=windowFor(scheduled);
  const {day}=window;
  let outcomes={}, selected=0;
  let invalid:ReturnType<typeof validationFailure>|undefined;
  async function attempt():Promise<Outcome> {
    if (await edition(db,day)) return 'exists';
    const reports=await collect(window,inputs.readers);
    outcomes=reports.outcomes;
    if (Object.values(outcomes).every(v=>v==='failed')) return 'failed';
    const history=await recent(db,day);
    const candidates=selectCandidates(reports.candidates,history,day,scheduled);
    if (!candidates.length) return 'empty';
    const controller=new AbortController();
    let body,timer:ReturnType<typeof setTimeout>|undefined;
    try {
      body=await Promise.race([
        generate(env.AI,candidates,history,day,scheduled,inputs.readArticle,controller.signal),
        new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('Generation timeout')),180000)})
      ]);
    } catch (error) {
      if (!(error instanceof InvalidIssue || error instanceof SyntaxError)) throw error;
      invalid=validationFailure(error);
      return 'invalid';
    } finally {
      controller.abort();
      if (timer!==undefined) clearTimeout(timer);
    }
    if (!body) return 'empty';
    selected=storiesOf(body).length;
    return await release(db,day,body,inputs.now())?'published':'exists';
  }
  const outcome=await attempt().catch(()=>'failed' as const);
  const report={day,outcome,sources:outcomes,selected,invalid};
  console.log(JSON.stringify(report));
  await db.prepare('INSERT INTO runs(id,day,scheduled,finished,outcome,sources,selected) VALUES (?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),day,new Date(scheduled).toISOString(),inputs.now().toISOString(),outcome,JSON.stringify(outcomes),selected).run();
  return report;
}

export default {
  async scheduled(event:ScheduledController,env:Bindings) {
    const result=await publish(event.scheduledTime,env);
    if (result.outcome==='failed' || result.outcome==='invalid') throw Error('AI Daily: '+result.outcome);
  }
} satisfies ExportedHandler<Bindings>;
