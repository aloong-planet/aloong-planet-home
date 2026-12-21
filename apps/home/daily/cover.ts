import {ui} from '../public/ui.js';
import {escapeHtml as html} from '../public/html.js';
import {storiesOf} from './issue.ts';
import type {Edition} from './store.ts';

const copy=ui.zh.daily;
const cyan='#22d3ee',white='#f8fafc',grey='#9fb2c4';
const pad=(n:number)=>String(n).padStart(2,'0');

// Each line is a complete string. A long headline can wrap without losing
// its subject or the qualification at the end of a claim.
function label(s:string,x:number,y:number,size:number,fill=white,weight=600,end=false) {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${end?'end':'start'}">${html(s)}</text>`;
}
// Prefer breaks between Chinese words or after a clause. The fallback
// still keeps Latin names and leading punctuation together.
const words=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'word'}):null;
const width=(s:string)=>Array.from(s).reduce((w,c)=>w+(/[ -~]/.test(c)?0.63:1),0);
function lines(s:string,x:number,mid:number,w:number,size:number) {
  if (width(s)*size<=w) return label(s,x,mid+size*.34,size);
  const chars=Array.from(s);
  const breaks=words?new Set(Array.from(words.segment(s),segment=>segment.index)):null;
  let split=1,best=Infinity;
  for (let i=1;i<chars.length;i++) {
    const left=chars.slice(0,i).join(''),right=chars.slice(i).join('');
    const cost=Math.max(width(left),width(right))
      +(breaks && !breaks.has(left.length)?3:0)
      -(/[，。：、]/u.test(left.at(-1)??'')?2.5:0)
      +(/[a-z0-9]$/i.test(left)&&/^[a-z0-9]/i.test(right)?6:0)
      +(/^[，。？！、）》：]/u.test(right)||/[《（]$/u.test(left)?5:0);
    if (best>cost) {best=cost;split=i;}
  }
  const a=chars.slice(0,split).join('').trim(),b=chars.slice(split).join('').trim();
  const font=Math.min(size,Math.floor(w/Math.max(width(a),width(b))));
  return label(a,x,mid-.34*font,font)+label(b,x,mid+font,font);
}

export function issueCover({number,day,body}:Edition) {
  const cover=body.cover;
  if (!cover) return '';
  const stories=storiesOf(body);
  const core=stories.slice(0,3);
  const date=day.slice(5).replace('-','.');
  const year=day.slice(0,4);
  const hero=cover.stat
    ? label(cover.stat.value,1042,219,Math.min(86,Math.floor(306/width(cover.stat.value))),white,750)
      +lines(cover.stat.label,1042,277,320,25)
    : lines(cover.question,1042,211,320,30);
  const topics=cover.topics.map((topic,i)=>label(topic,1042+i%2*166,414+Math.floor(i/2)*46,
    Math.min(21,Math.floor(146/width(topic))),white,500));
  // Keep the complete top three, date and issue number in the center square.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1410" height="600" viewBox="0 0 1410 600" font-family="Arial, PingFang SC, Noto Sans CJK SC, sans-serif">
    <defs><pattern id="mesh" width="47" height="47" patternUnits="userSpaceOnUse"><path d="M47 0H0V47" fill="none" stroke="#1b3546" stroke-width="1" opacity=".42"/></pattern></defs>
    <rect width="1410" height="600" fill="#0b0f15"/><rect width="1410" height="600" fill="url(#mesh)"/>
    <path d="M0 3H1410" stroke="#06b6d4" stroke-width="6"/>
    <path d="M396 52V548 M1014 52V548 M0 496H1410" stroke="#253949" stroke-width="1.5"/>
    <path d="M48 68H90 M1042 68H1084 M440 496H549" stroke="${cyan}" stroke-width="5"/>
    ${label(copy.masthead,48,111,23,cyan)}${label(date,43,229,100,white,700)}
    ${label(copy.issue(number)+'   /   '+copy.count(stories.length),48,282,24,grey,500)}
    ${stories.slice(3,5).map((s,i)=>label(pad(i+4),48,351+i*90,19,cyan)+lines(s.headline,89,344+i*90,273,21)).join('')}
    ${label(copy.brand,48,550,18,grey)}
    <rect x="440" y="64" width="146" height="52" rx="3" fill="#06b6d4"/>
    ${label(copy.name,459,101,30,'#071117',700)}${label(date,970,104,36,cyan,600,true)}
    ${core.map((s,i)=>{
      const mid=135+(i+.5)*(337/core.length);
      return `<rect x="440" y="${mid-17}" width="44" height="34" rx="3" fill="#0d2b33" stroke="#07859b"/>${label(pad(i+1),450,mid+7,19,cyan)}${lines(s.headline,501,mid,466,33)}`;
    }).join('')}
    ${label(copy.issue(number),440,550,23,grey)}${label(year,970,550,24,grey,600,true)}
    ${label(cover.stat?copy.figure:copy.question,1042,111,23,cyan)}${hero}
    ${label(copy.topics,1042,368,18,cyan)}${topics.join('')}
    ${label(day,1360,550,19,grey,500,true)}
  </svg>`;
}
