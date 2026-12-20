// Offline only. The operator reviews the statement and applies it through authenticated D1 tooling.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {correction} from '../daily/store.ts';

export function correctionStatement(day,expected,body,reason,now) {
  const {sql,values}=correction(day,expected,body,reason,now);
  // D1's SQL console has no bind arguments. Only integers and hex-encoded UTF-8 are interpolated.
  return sql.replace(/\?(\d+)/g,(_,i)=>{
    const value=values[Number(i)-1];
    return typeof value==='number'?String(value):`CAST(X'${Buffer.from(value,'utf8').toString('hex')}' AS TEXT)`;
  })+' RETURNING day,revision,modified;';
}

if (import.meta.url===pathToFileURL(process.argv[1]||'').href) {
  if (process.argv.length!==3) throw Error('Expected one correction JSON file.');
  const {day,expected,body,reason}=JSON.parse(readFileSync(process.argv[2],'utf8'));
  process.stdout.write(correctionStatement(day,expected,body,reason,new Date())+'\n');
}
