import {ui} from '../public/ui.js';
import {validDay} from '../daily/catalog.ts';
import {archive,edition,inventory,latest} from '../daily/store.ts';
import {archivePage,issuePage,sitemap,teaser} from '../daily/render.ts';

interface Bindings {AI_DAILY?:D1Database;ASSETS:Fetcher}

function response(text:string, status=200, type='text/html') {
  const headers=new Headers({'content-type':type+'; charset=utf-8','cache-control':'no-store'});
  if (status>=400) headers.set('X-Robots-Tag','noindex');
  if (status===503) headers.set('Retry-After','300');
  return new Response(text,{status,headers});
}

async function read(request:Request,env:Bindings) {
  const url=new URL(request.url);
  const path=url.pathname;
  const db=env.AI_DAILY;
  // Fetch a complete shell without validators for the static asset. They cannot validate a dynamic response.
  const asset=(name:string)=>env.ASSETS.fetch(new URL(name,url.origin).href);
  if (path==='/' || path==='/en/') {
    const shell=await asset(path);
    if (!shell.ok) return shell;
    const source=await shell.text();
    try {
      const current=db && await latest(db);
      if (current) return response(source.replace('<!--daily:latest-->',()=>teaser(path==='/'?'zh':'en',current)));
    } catch {console.error('AI Daily homepage read failed');}
    return response(source);
  }
  const missing=async()=>response(await (await asset('/404')).text(),404);
  const alias=path.replace(/(?:\/|\.html)$/,'');
  const date=alias.slice('/ai-daily/'.length);
  const map=path==='/sitemap-ai-daily.xml';
  if (!map && alias!=='/ai-daily' && !(alias.startsWith('/ai-daily/') && validDay(date))) return missing();
  if (!map && alias!==path) return Response.redirect(new URL(alias+url.search,url.origin).href,301);
  try {
    if (!db) throw Error('No database');
    if (map) return response(sitemap(await inventory(db)),200,'application/xml');
    if (path==='/ai-daily') return response(archivePage(await archive(db)));
    const item=await edition(db,date);
    return item ? response(issuePage(item)) : missing();
  } catch {
    console.error('AI Daily read failed');
    return response(ui.zh.daily.unavailable,503,'text/plain');
  }
}

export const onRequest:PagesFunction<Bindings> = async ({request,env,next})=>{
  const {pathname}=new URL(request.url);
  // Pages dev can dispatch requests outside the deployed route allowlist.
  if (!['/','/en/','/ai-daily','/ai-daily.html','/sitemap-ai-daily.xml'].includes(pathname) &&
      !pathname.startsWith('/ai-daily/')) return next();
  if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  const result=await read(request,env);
  return request.method==='HEAD'?new Response(null,result):result;
};
