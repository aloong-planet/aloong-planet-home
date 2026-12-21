import {ui,ORIGIN,type Language} from '../public/ui.js';
import {escapeHtml as html} from '../public/html.js';
import {ICONS, SITE_NAME, SHARE_IMAGE, shareTags, structuredData} from './metadata.js';
import {issueCover} from './cover.ts';
import {storiesOf} from './issue.ts';
import type {Edition,edition,inventory} from './store.ts';

const zh=ui.zh.daily;
const archivePath='/ai-daily';
const issuePath=(day:string)=>archivePath+'/'+day;
const pad=(n:number)=>String(n).padStart(2,'0');
const dayTag=(day:string)=>`<time datetime="${day}">${day}</time>`;

export function dailySection(lang:Language,item:Edition|null) {
  const copy=ui[lang].daily;
  return `<section id="ai-daily" class="ap-daily" aria-labelledby="daily-title">
    <header><h2 class="ap-section-title" id="daily-title">${copy.name}.</h2>
      <a class="ap-link" href="${archivePath}" hreflang="zh-CN">${copy.all}</a></header>
    ${item?teaser(lang,item):'<!--daily:latest-->'}
  </section>`;
}

export function teaser(lang:Language,item:Edition) {
  const copy=ui[lang].daily;
  const en=lang==='en';
  const {day,number,body}=item;
  const stories=storiesOf(body), url=issuePath(day);
  const more=stories.slice(1,3).map((story,i)=>`<a href="${url}#story-${i+2}" hreflang="zh-CN">
    <span>${pad(i+2)}</span><div><strong>${html(en?story.headlineEn:story.headline)}</strong><small>${html(story.source)}</small></div></a>`);
  return `<div class="ap-daily-lead">
    <a href="${url}" hreflang="zh-CN">
      <div class="ap-daily-meta"><b>${copy.issue(number)}</b>${dayTag(day)}<span>${copy.count(stories.length)}</span></div>
      <h3>${html(en?body.titleEn:body.title)}</h3><p>${html(en?body.summaryEn:body.summary)}</p>
      <span class="ap-link">${copy.full}</span>
    </a>
    ${more.length?`<div class="ap-daily-more"><h3>${copy.more}</h3>${more.join('')}</div>`:''}
  </div>`;
}

type PageOptions={content:string; issue?:Edition; noindex?:boolean};
function page({content,issue,noindex}:PageOptions) {
  const title=(issue?issue.day+' · '+issue.body.title+' · ':'')+zh.name+' · '+SITE_NAME;
  const description=issue?.body.summary??zh.description;
  const url=ORIGIN+(issue?issuePath(issue.day):archivePath);
  const tags=shareTags({type:issue?'article':'website',title,description,url,image:SHARE_IMAGE});
  if (issue) {
    tags.push(`<meta property="article:published_time" content="${issue.published}">`,
      `<meta property="article:modified_time" content="${issue.modified}">`,
      structuredData({'@type':'Article',headline:issue.body.title,description,mainEntityOfPage:url,url,
        datePublished:issue.published,dateModified:issue.modified,inLanguage:'zh-CN',
        citation:storiesOf(issue.body).flatMap(s=>[s,...(s.also??[])].map(c=>c.url)),
        publisher:{'@type':'Organization',name:SITE_NAME,url:ORIGIN+'/'}}));
  }
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${html(title)}</title><meta name="description" content="${html(description)}">
<link rel="canonical" href="${url}">${noindex?'<meta name="robots" content="noindex">':''}
${tags.join('\n')}
${ICONS}<link rel="stylesheet" href="/site.css">
<script type="module" src="/navigation.js"></script>
<script type="module" src="/visitor.js"></script>
${issue?'<script type="module" src="/daily.js"></script>':''}
</head><body class="ap-site">
<div data-site-navigation data-page="${issue?'edition':'archive'}"></div>
${content}</body></html>`;
}

// Decorative orbital drawing. Geometry is fixed and the wire takes the site's accent.
function planet() {
  const meridians=Array.from({length:12},(_,i)=>`<ellipse rx="${(181*Math.sin((i+1)*Math.PI/26)).toFixed(1)}" ry="181"/>`);
  const parallels=Array.from({length:17},(_,i)=>{
    const a=(i-8)*Math.PI/18;
    return `<ellipse cy="${(171*Math.sin(a)).toFixed(1)}" rx="${(181*Math.cos(a)).toFixed(1)}" ry="${(59*Math.cos(a)).toFixed(1)}"/>`;
  });
  return `<svg class="ap-daily-orbit" aria-hidden="true" viewBox="0 0 696 430" fill="none" stroke="currentColor" stroke-width="1.4">
    <g transform="translate(352 219) rotate(25)"><circle r="181"/>${meridians.join('')}${parallels.join('')}</g>
    <g transform="translate(330 217) rotate(-22)"><ellipse rx="294" ry="65" stroke-width="2.4"/>
    <circle cx="-263" cy="29" r="12" fill="currentColor"/><circle cx="235" cy="-39" r="32" stroke="none" fill="var(--daily-sun)"/></g></svg>`;
}

const weekday=new Intl.DateTimeFormat('zh-CN',{weekday:'short',timeZone:'Asia/Shanghai'});
const monthLabel=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long',timeZone:'Asia/Shanghai'});
function row(item:Edition,latest:boolean) {
  const {body,day,number}=item;
  const stories=storiesOf(body);
  const picks=stories.slice(1,3).map(s=>`<div><small>${html(s.source)}</small>${html(s.headline)}</div>`);
  return `<li><a href="${issuePath(day)}" hreflang="zh-CN" class="ap-daily-row">
    <time datetime="${day}"><strong>${day.slice(-2)}</strong>${weekday.format(new Date(day))}</time>
    <div><h3>${html(body.title)}</h3><p>${html(body.summary)}</p>
      ${picks.length?`<div class="ap-daily-picks">${picks.join('')}</div>`:''}
      <div class="ap-daily-meta"><b>${zh.issue(number)}</b><span>${zh.count(stories.length)}</span>${latest?`<b>${zh.latest}</b>`:''}</div>
    </div><span class="ap-link">${zh.full}</span></a></li>`;
}

const homeLink=`<a class="ap-link" href="/">${zh.home}</a>`;
export function archivePage(items:Edition[]) {
  const months=new Map<string,Edition[]>();
  for (const item of items) {
    const key=item.day.slice(0,7);
    if (!months.has(key)) months.set(key,[]);
    months.get(key)!.push(item);
  }
  const header=`<h1>${zh.name}.</h1>`;
  const groups=[...months.values()].map((month,i)=>`<header>${i?'':header}
    <h2>${monthLabel.format(new Date(month[0].day))}</h2><span>${zh.monthly(month.length)}</span>${i?'':planet()}</header>
    <ol>${month.map(item=>row(item,item===items[0])).join('')}</ol>`);
  return page({noindex:!items.length,content:`<main class="ap-daily-archive">
    ${groups.length?groups.join(''):`<header>${header}${planet()}</header><p>${zh.empty}</p>`}
    <footer class="ap-daily-bottom">${homeLink}<span>${zh.generated}</span></footer>
  </main>`});
}

type Detail=NonNullable<Awaited<ReturnType<typeof edition>>>;
export function issuePage(item:Detail) {
  const {day,number,body,older,newer}=item;
  const directory=body.groups.map(({label,stories},i)=>`<li><a href="#topic-${i+1}">${html(label)}<span>${pad(stories.length)}</span></a></li>`);
  const references:string[]=[];
  const cover=issueCover(item);
  const coverSource=cover?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(cover):'';
  const graphic=cover?`<details class="ap-daily-cover"><summary>${zh.cover}</summary>
    <a href="${coverSource}" download="ai-daily-${day}.svg">
      <img width="1410" height="600" alt="${html(zh.cover+' · '+body.title)}" src="${coverSource}">
      ${zh.saveCover}
    </a></details>`:'';
  let count=0;
  function sources(s:ReturnType<typeof storiesOf>[number]) {
    return [s,...(s.also??[])].map(c=>{
      const link=(label:string)=>`<a href="${html(c.url)}" target="_blank" rel="noopener noreferrer">${html(label)}</a>`;
      const index=references.length+1;
      const date=c.published?new Date(Date.parse(c.published)+8*3_600_000).toISOString().slice(0,10):'';
      references.push(`<li><span>${pad(index)}</span><div>${link(c.originalTitle)}
        <small>${html(c.source)}${date?' · '+dayTag(date):''}</small></div></li>`);
      return link(c.source+(body.cover?' ['+index+']':''));
    }).join(' ');
  }
  const topics=body.groups.map(({label,stories},i)=>{
    const articles=stories.map(s=>`<article id="story-${++count}"><h3><span>${pad(count)}</span>${s.brief?`<small>${zh.brief}</small>`:''}${html(s.headline)}</h3>
      <p>${html(s.text)}</p><p class="ap-daily-note"><b>${zh.note}</b>${html(s.note)}</p>
      <div>${zh.source} ${sources(s)}</div>
    </article>`);
    return `<section id="topic-${i+1}"><h2>${html(label)}</h2>${articles.join('')}</section>`;
  });
  const adjacent=(target:string|null,text:string)=>target?`<a href="${issuePath(target)}" hreflang="zh-CN">${text} ${dayTag(target)}</a>`:'';
  return page({issue:item,content:`<main class="ap-daily-issue" id="top">
    <header><div class="ap-daily-meta"><a href="${archivePath}" hreflang="zh-CN">${zh.name}</a><span>${zh.issue(number)}</span>${dayTag(day)}</div>
      <h1>${html(body.title)}</h1>${cover?`<b class="ap-daily-intro">${zh.lead}</b>`:''}<p>${html(body.intro)}</p>
      <div class="ap-daily-meta"><span>${zh.generated}</span><span>${zh.count(count)}</span>${graphic}</div>
      ${item.correction?`<p class="ap-daily-note"><b>${zh.corrected}</b>${html(item.correction)}</p>`:''}
    </header>
    <nav class="ap-daily-toc" aria-label="${zh.contents}"><p>${zh.contents}</p><ol>${directory.join('')}</ol></nav>
    <div class="ap-daily-text">${topics.join('')}
      <section><h2>${zh.closing}</h2><p>${html(body.closing)}</p></section>
      ${cover?`<aside class="ap-daily-references"><h2>${zh.originals}</h2><ol>${references.join('')}</ol></aside>`:''}
      <nav class="ap-daily-pager">${adjacent(older,zh.previous)}<a href="#top">${zh.top}</a>${adjacent(newer,zh.next)}</nav>
      <footer class="ap-daily-bottom"><a class="ap-link" href="${archivePath}" hreflang="zh-CN">${zh.back}</a>${homeLink}</footer>
    </div>
  </main>`});
}

export function sitemap(rows:Awaited<ReturnType<typeof inventory>>) {
  const entries=rows.map(({day,modified})=>`<url><loc>${ORIGIN}${issuePath(html(day))}</loc><lastmod>${html(modified)}</lastmod></url>`);
  if (entries.length) entries.unshift(`<url><loc>${ORIGIN}${archivePath}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('\n')}</urlset>`;
}
