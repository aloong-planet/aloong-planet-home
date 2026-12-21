import {ORIGIN} from '../../../public/ui.js';
import {accept,delivery} from '../../../daily/delivery.ts';

interface Bindings { AI_DAILY?:D1Database; AI_DAILY_PUSH_KEY?:string }
const endpoint='/api/ai-daily/publish';
const limit=96*1024;
const encoder=new TextEncoder();

function reply(status:number,data:unknown) {
  const headers:Record<string,string>={'Cache-Control':'no-store','X-Robots-Tag':'noindex'};
  if (status===405) headers.Allow='POST';
  return Response.json(data,{status,headers});
}

async function signedBytes(request:Request,prefix:Uint8Array) {
  const reader=request.body?.getReader();
  if (!reader) return;
  const result=new Uint8Array(limit+prefix.length);
  result.set(prefix);
  let offset=prefix.length;
  while (true) {
    const {value,done}=await reader.read();
    if (done) return result.subarray(0,offset);
    if (offset+value.length>result.length) {
      await reader.cancel();
      return;
    }
    result.set(value,offset);
    offset+=value.length;
  }
}

export const onRequest:PagesFunction<Bindings>=async ({request,env})=>{
  const key=env.AI_DAILY_PUSH_KEY;
  if (request.url!==ORIGIN+endpoint || !env.AI_DAILY || !key || !/^[a-f0-9]{64}$/.test(key))
    return reply(404,{error:'disabled'});
  if (request.method!=='POST') return reply(405,{error:'method'});
  const headers=request.headers;
  if (headers.get('content-type')!=='application/json' || headers.has('content-encoding'))
    return reply(415,{error:'type'});
  const time=headers.get('x-sent-at')??'';
  const signature=headers.get('x-signature')??'';
  const denied=()=>reply(401,{error:'unauthorized'});
  if (!/^\d{13}$/.test(time) || Math.abs(Date.now()-Number(time))>300000 ||
      !/^[a-f0-9]{64}$/.test(signature)) return denied();
  const prefix=encoder.encode('POST\n'+endpoint+'\n'+time+'\n');
  const data=await signedBytes(request,prefix).catch(()=>undefined);
  if (!data) return reply(413,{error:'size'});
  const hmac=await crypto.subtle.importKey('raw',encoder.encode(key),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const mac=Uint8Array.from(signature.match(/../g)!,p=>parseInt(p,16));
  if (!await crypto.subtle.verify('HMAC',hmac,mac,data)) return denied();

  const now=new Date();
  let job;
  try {
    const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data.subarray(prefix.length));
    job=delivery(JSON.parse(text),now);
  } catch {
    return reply(422,{error:'invalid'});
  }
  try {
    const result=await accept(env.AI_DAILY,job,now);
    return reply('error' in result?409:result.status==='published'?201:200,result);
  } catch {
    return reply(503,{error:'storage'});
  }
};
