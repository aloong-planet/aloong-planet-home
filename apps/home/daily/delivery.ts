import {validDay} from './catalog.ts';
import {object,validateBody} from './issue.ts';

// Compare against the allowlisted public projection, independent of key order.
// No private draft fields, implicit string conversions or rewritten URLs.
function matches(input:unknown,normalized:unknown):boolean {
  if (input===normalized) return true;
  if (Array.isArray(input)) {
    return Array.isArray(normalized) && input.length===normalized.length &&
      input.every((v,i)=>matches(v,normalized[i]));
  }
  if (!input || !normalized || typeof input!=='object' || typeof normalized!=='object') return false;
  const original=object(input), result=object(normalized);
  return Object.keys(original).every(key=>Object.hasOwn(result,key) && matches(original[key],result[key]));
}

export function delivery(input:unknown,now:Date) {
  const {day,seq,body,...extra}=object(input);
  const today=new Date(now.getTime()+8*3600000).toISOString().slice(0,10);
  if (Object.keys(extra).length || typeof day!=='string' || !validDay(day) || day>today ||
      typeof seq!=='number' || !Number.isSafeInteger(seq) || seq<1) throw Error('Invalid delivery');
  const value=validateBody(body);
  if (!matches(body,value)) throw Error('Invalid public fields');
  const stories=value.groups.flatMap(g=>g.stories);
  for (const story of stories) {
    for (const citation of [story,...(story.also??[])]) {
      for (const key of new URL(citation.url).searchParams.keys()) {
        if (/token|secret|signature|password|api[_-]?key|^key$|^auth$/i.test(key)) throw Error('Private link');
      }
    }
  }
  const english=[value.titleEn,value.summaryEn,...stories.map(s=>s.headlineEn)];
  if (english.some(v=>/^(titleEn|headlineEn|summaryEn)$/i.test(v))) throw Error('Missing translation');
  const content=JSON.stringify(value);
  if (/<\/?[a-z][^>]*>/i.test(content)) throw Error('Unexpected markup');
  return {day,seq,content};
}

interface Receipt {
  day:string; number:number; revision:number; published:string; modified:string; seq:number; digest:string
}

export async function accept(db:D1Database,job:ReturnType<typeof delivery>,now:Date) {
  const {day,seq,content}=job;
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(content));
  const digest=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');

  // Take the writer lock before choosing an issue number. A later, identical
  // delivery still advances the sequence so delayed edits cannot replace it.
  const append=db.prepare(`INSERT INTO editions(day,revision,number,published,modified,correction,body)
    SELECT ?1, coalesce(e.revision,0)+1,
           coalesce(e.number,(SELECT coalesce(max(number),0)+1 FROM editions)),
           coalesce(e.published,?2),
           CASE WHEN e.modified>=?2 THEN strftime('%Y-%m-%dT%H:%M:%fZ',e.modified,'+0.001 seconds')
                ELSE ?2 END, '', ?3
    FROM (SELECT 1) LEFT JOIN current_editions e ON e.day=?1
    WHERE (e.body IS NULL OR e.body<>?3)
      AND ?4>coalesce((SELECT sequence FROM daily_deliveries WHERE day=?1),0)`)
    .bind(day,now.toISOString(),content,seq);
  const record=db.prepare(`INSERT INTO daily_deliveries(day,sequence,digest) VALUES (?1,?2,?3)
    ON CONFLICT(day) DO UPDATE SET sequence=excluded.sequence,digest=excluded.digest
    WHERE daily_deliveries.sequence<excluded.sequence`).bind(day,seq,digest);
  const read=db.prepare(`SELECT day,number,revision,published,modified,sequence AS seq,digest
    FROM current_editions JOIN daily_deliveries USING(day) WHERE day=?1`).bind(day);
  const [edition,cursor,result]=await db.batch<Receipt>([append,record,read]);
  const {digest:stored,...receipt}=result.results[0];
  if (receipt.seq!==seq || stored!==digest) return {error:receipt.seq>seq?'stale':'conflict'} as const;
  const status=edition.meta.changes ? (receipt.revision===1?'published':'updated')
    : cursor.meta.changes ? 'unchanged':'duplicate';
  return {status,...receipt,path:'/ai-daily/'+day} as const;
}
