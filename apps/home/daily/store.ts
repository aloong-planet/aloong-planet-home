import {line,validateBody,type Body} from './issue.ts';
import {validDay} from './catalog.ts';

type Row={day:string;revision:number;number:number;published:string;modified:string;correction:string;body:string};
export type Edition=Omit<Row,'body'>&{body:Body};
function decode(row:Row):Edition {
  if (!validDay(row.day) || !Number.isSafeInteger(row.number) || row.number<1 ||
      !Number.isSafeInteger(row.revision) || row.revision<1 ||
      new Date(row.published).toISOString()!==row.published ||
      new Date(row.modified).toISOString()!==row.modified || row.modified<row.published) throw Error('Invalid edition');
  return {...row,body:validateBody(JSON.parse(row.body))};
}

export async function latest(db:D1Database) {
  const row=await db.prepare('SELECT * FROM current_editions ORDER BY day DESC LIMIT 1').first<Row>();
  return row && decode(row);
}
export async function edition(db:D1Database,day:string) {
  const row=await db.prepare(`SELECT *,
    (SELECT max(day) FROM editions WHERE day < ?1) AS older,
    (SELECT min(day) FROM editions WHERE day > ?1) AS newer
    FROM current_editions WHERE day=?1`).bind(day).first<Row & {older:string|null;newer:string|null}>();
  return row && {...decode(row),older:row.older,newer:row.newer};
}
export async function archive(db:D1Database) {
  const {results}=await db.prepare('SELECT * FROM current_editions ORDER BY day DESC').all<Row>();
  return results.map(decode);
}
export async function inventory(db:D1Database) {
  const {results}=await db.prepare('SELECT day,modified FROM current_editions ORDER BY day DESC').all<Pick<Row,'day'|'modified'>>();
  return results;
}
export async function recent(db:D1Database,day:string) {
  const {results}=await db.prepare(`SELECT * FROM current_editions WHERE day>=date(?1,'-7 days') AND day<?1 ORDER BY day DESC`)
    .bind(day).all<Row>();
  return results.map(decode).flatMap(e=>e.body.groups.flatMap(g=>g.stories.map(s=>({
    day:e.day,url:s.url,originalTitle:s.originalTitle
  }))));
}

// A single statement acquires the SQLite writer lock before assigning a number. Failed races cannot spend a number.
export async function release(db:D1Database,day:string,body:Body,now:Date) {
  if (!validDay(day)) throw Error('Invalid date');
  const result=await db.prepare(`INSERT INTO editions(day, revision, number, published, modified, correction, body)
    SELECT ?1, 1, (SELECT coalesce(max(number),0)+1 FROM editions), ?2, ?2, '', ?3
    WHERE NOT EXISTS (SELECT 1 FROM editions WHERE day=?1)`)
    .bind(day,now.toISOString(),JSON.stringify(validateBody(body))).run();
  return result.meta.changes===1;
}

export function correction(day:string,expected:number,body:unknown,reason:string,now:Date) {
  if (!validDay(day) || !Number.isSafeInteger(expected) || expected<1) throw Error('Invalid correction');
  const sql=`INSERT INTO editions(day, revision, number, published, modified, correction, body)
    SELECT day, revision+1, number, published, ?3, ?4, ?5 FROM current_editions
    WHERE day=?1 AND revision=?2 AND modified<?3 AND body<>?5`;
  return {sql,values:[day,expected,now.toISOString(),line(reason,300),JSON.stringify(validateBody(body))]};
}
