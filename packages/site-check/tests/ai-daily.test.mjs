import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {startDaily} from './helpers/daily-site.mjs'
import {openPage} from './helpers/built-home.mjs'

test('published issues reach both homepages, monthly archive, topics and neighboring days through the deployed routes',async t=>{
  const server=await startDaily()
  t.after(()=>server.cloud.dispose())
  const browser=await chromium.launch()
  t.after(()=>browser.close())
  await server.add('2026-11-30',1)
  await server.add('2026-12-02',8)
  const context=await browser.newContext({viewport:{width:390,height:800},reducedMotion:'reduce'})
  const page=await openPage(server,context,'/en/')
  page.setDefaultTimeout(4500)
  assert.match(await page.locator('#ai-daily').innerText(),/New model tools for developers/)
  assert.equal(await page.locator('#ai-daily a[hreflang="zh-CN"]').count(),4)
  await page.getByText('Model tooling 2',{exact:true}).click()
  await page.waitForURL('**/ai-daily/2026-12-02#story-3')
  assert.equal(await page.locator('article:target').count(),1)
  assert.equal(await page.locator('article a').count(),8)
  await page.locator('a[href="#topic-2"]').click()
  await page.waitForSelector('a[href="#topic-2"][aria-current=location]')
  const top=await page.locator('#topic-2').evaluate(e=>e.getBoundingClientRect().top)
  assert(top>=96 && top<125,String(top))
  await page.locator('a[href="/ai-daily/2026-11-30"]').click()
  await page.waitForSelector('article')
  assert.equal(await page.locator('article').count(),1)
  assert.equal(await page.locator('a[href="/ai-daily/2026-12-02"]').count(),1)
  await page.locator('.ap-nav a[href="/ai-daily"]').click()
  await page.waitForSelector('.ap-daily-archive')
  assert.equal(await page.locator('.ap-daily-archive h2').count(),2)
  assert.equal(await page.locator('.ap-daily-archive li > a').first().getAttribute('href'),'/ai-daily/2026-12-02')
  await page.locator('.ap-lang a').click()
  await page.waitForURL('**/en/#ai-daily')
  for(const name of ['light','dark']){
    await page.emulateMedia({colorScheme:name})
    for(const path of ['/','/en/','/ai-daily','/ai-daily/2026-12-02']){
      await page.goto(server.origin+path)
      for(const width of [320,390,700,701,1280]){
        await page.setViewportSize({width,height:810})
        const actual=await page.evaluate(()=>{
          const box=s=>document.querySelector(s)?.getBoundingClientRect()
          const style=getComputedStyle(document.body)
          return {width:document.documentElement.scrollWidth,post:box('.ap-home-blog')?.top,daily:box('#ai-daily')?.top,
            paper:style.backgroundColor, tokens:['copy','sun','rule','wash'].map(k=>style.getPropertyValue('--daily-'+k).trim()),
            fits:box('.ap-header-end').left>=box('.ap-brand').right &&
              (innerWidth<=700 || (box('.ap-brand').right<=box('.ap-nav').left && box('.ap-nav').right<=box('.ap-header-end').left))}
        })
        assert.equal(actual.width,width,path+' at '+width)
        assert(actual.fits,path+' header at '+width)
        assert.equal(actual.paper,name==='light'?'rgb(250, 250, 249)':'rgb(22, 23, 21)')
        assert.deepEqual(actual.tokens,name==='light'?['#40433f','#ffad57','#c8d4e7','#edf2fa']:['#d2d3cc','#ffad57','#384c70','#1f293e'])
        if(path==='/'||path==='/en/'){
          assert.equal(await page.locator('.ap-home-post').count(),4)
          assert(width<=700?actual.daily<actual.post:actual.daily>actual.post)
        }
      }
    }
  }
  const noScript=await browser.newContext({javaScriptEnabled:false})
  const plain=await openPage(server,noScript,'/')
  await plain.locator('#ai-daily header a').click()
  await plain.locator('main li a').first().click()
  assert.equal(await plain.locator('article').count(),8)
  assert.match(await plain.locator('article').first().innerText(),/工具支持本地测试/)
  const response=await fetch(server.origin+'/sitemap-ai-daily.xml')
  assert.match(await response.text(),/https:\/\/aloongplanet.com\/ai-daily\/2026-12-02/)
})
