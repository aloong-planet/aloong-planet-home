// Run from the site-check workspace with pnpm exec node. A local prototype check only.
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';

const {chromium}=createRequire(join(process.cwd(),'package.json'))('playwright');
const dir=fileURLToPath(new URL('../',import.meta.url));
const files=readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.html'));
const assets=['ai-daily.css','ai-daily-copy.js','ai-daily-issues.js','ai-daily-art.js','ai-daily.js'];
const views=files.filter(f=>{
  const source=readFileSync(join(dir,f),'utf8');
  const marked=source.includes('data-shared-block="ai-daily"');
  for(const asset of assets)assert.equal(source.includes('../_shared/'+asset),marked && (asset!=='ai-daily-art.js'||source.includes('data-page="archive"')),f+' '+asset);
  return marked;
});
assert(views.length);
const browser=await chromium.launch({channel:'chrome'});
const errors=[];
try {
  const context=await browser.newContext();const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url()));
  await page.goto(pathToFileURL(join(dir,'index.html')).href+'#ai-daily/home');
  const gallery=page;
  const sample=await page.context().newPage();
  sample.on('pageerror',e=>errors.push(e.message));
  sample.on('requestfailed',r=>errors.push(r.url()));
  for(const file of views) {
    const pageURL=pathToFileURL(join(dir,file)).href;
    const colors={};
    for(const mode of ['light','dark']){
      await gallery.evaluate(mode=>DemoDimensions.set({mode}),mode);
      await sample.goto(pageURL+'#A');
      await sample.waitForSelector(`[data-demo-mode="${mode}"] [data-layout="A"]`,{timeout:2000});
      for(const width of [320,390,700,701,960,1280,1440]){
        await sample.setViewportSize({width,height:900});
        const actual=await sample.evaluate(()=>{
          const nodes=sel=>Array.from(document.querySelectorAll(sel));
          const one=sel=>{
            const matches=nodes(sel);
            if(matches.length!==1||!document.contains(matches[0]))throw new Error('Mount '+sel);
            return matches[0];
          };
          const header=one('[data-shared-block="ai-daily-nav"]');
          const site=one('[data-shared-block="ai-daily"]');
          const h=header.getBoundingClientRect();
          const a=nodes('[data-shared-block="ai-daily-art"]');
          const palette=getComputedStyle(document.documentElement);
          const tokens=Array.from(palette).filter(k=>k.startsWith('--aidp-')&&!['--aidp-mono','--aidp-bar'].includes(k));
          if(one('.aidp-header')!==header||h.width!==innerWidth||getComputedStyle(header).position!=='sticky') throw new Error('Header');
          if(site.dataset.page==='archive'){
            if(!a.length||a.some(m=>!document.contains(m)||m.querySelectorAll('svg').length!==1))throw new Error('Artwork mount');
          }
          if(nodes('.aidp-archive-orbit').some(n=>!a.includes(n)))throw new Error('Unmarked illustration');
          for(const el of site.querySelectorAll('[data-goto]')) {
            if(!el.dataset.gotoHref||!window.PROTOTYPES.some(p=>p.module+'/'+p.id===el.dataset.goto)) throw new Error('Bad navigation');
          }
          if(document.documentElement.scrollWidth>innerWidth)throw new Error('Horizontal overflow '+location.href+' '+innerWidth);
          const spans=[...header.children].map(el=>el.getBoundingClientRect());
          if(spans[0].right>spans[2].left||innerWidth>700&&(spans[0].right>spans[1].left||spans[1].right>spans[2].left))throw new Error('Header overlap '+innerWidth);
          return {height:h.height,paint:getComputedStyle(header).backgroundColor,palette:Object.fromEntries(tokens.map(k=>[k,palette.getPropertyValue(k).trim()]))};
        });
        assert.equal(actual.height,width<=700?96:76);
        assert.equal(actual.paint,mode==='light'?'rgb(250, 250, 249)':'rgb(22, 23, 21)');
        if(colors[mode])assert.deepEqual(actual.palette,colors[mode]);
        colors[mode]=actual.palette;
      }
    }
    const fixed=['shot','sun'];
    const keys=Object.keys(colors.light);
    assert(keys.length>0);
    for(const key of keys) {
      assert(colors.light[key]&&colors.dark[key]);
      assert.equal(colors.light[key]===colors.dark[key],fixed.includes(key.slice('--aidp-'.length)),key);
    }
    console.log(file,keys.length+' verified colors', 'both appearances at 7 widths');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
