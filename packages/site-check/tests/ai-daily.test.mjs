import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {WIDTHS,widthProblem} from '../src/widths.mjs'
import {startDaily} from './helpers/daily-site.mjs'
import {openPage} from './helpers/built-home.mjs'
import {draft} from '../../../apps/home/tests/helpers/ai-daily.mjs'

test('published issues reach both homepages, monthly archive, topics and neighboring days through the deployed routes',async t=>{
  const server=await startDaily()
  t.after(()=>server.cloud.dispose())
  const browser=await chromium.launch()
  t.after(()=>browser.close())
  const brief=draft(3)
  brief.stories[2].topic='新产品'
  await server.add('2026-11-29',3,brief)
  await server.add('2026-11-30',1)
  await server.add('2026-12-02',8)
  const context=await browser.newContext({viewport:{width:390,height:800},reducedMotion:'reduce'})
  const page=await openPage(server,context,'/en/')
  page.setDefaultTimeout(15_000)
  assert.match(await page.locator('#ai-daily').innerText(),/New model tools for developers/)
  assert.equal(await page.locator('#ai-daily a[hreflang="zh-CN"]').count(),4)
  assert.deepEqual(await page.locator('.ap-daily-more strong').allTextContents(),['Model tooling 1','Model tooling 2'])
  assert.deepEqual(await page.locator('.ap-daily-more small').allTextContents(),['OpenAI','OpenAI'])
  const register=()=>page.waitForResponse(r=>new URL(r.url()).pathname==='/api/visitor' &&
    r.request().method()==='POST' && r.status()===200)
  await page.clock.install()
  const polls=[]
  page.on('request',r=>{if (new URL(r.url()).pathname==='/api/visitor' && new URL(r.url()).searchParams.has('total')) polls.push(r.url())})
  const registration=register()
  await page.getByText('Model tooling 2',{exact:true}).click()
  await page.waitForURL('**/ai-daily/2026-12-02#story-3')
  await registration
  await page.clock.fastForward(31_000)
  assert.equal(await page.locator('[data-visitor-counter]').count(),0)
  assert.equal(await page.locator('.ap-nav [aria-current=true]').getAttribute('href'),'/ai-daily')
  assert.equal(await page.locator('article:target').count(),1)
  assert.equal(await page.locator('article a').count(),8)
  assert.equal(await page.locator('.ap-daily-references li').count(),8)
  const cover=page.locator('.ap-daily-cover')
  await cover.locator('summary').click()
  assert.equal(await cover.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth}),1410)
  await cover.locator('summary').click()
  await page.locator('a[href="#topic-2"]').click()
  await page.waitForSelector('a[href="#topic-2"][aria-current=location]')
  const top=await page.locator('#topic-2').evaluate(e=>e.getBoundingClientRect().top)
  assert(top>=96 && top<125,String(top))
  await page.locator('a[href="/ai-daily/2026-11-30"]').click()
  await page.waitForSelector('article')
  assert.equal(await page.locator('article').count(),1)
  assert.equal(await page.locator('a[href="/ai-daily/2026-12-02"]').count(),1)
  assert.equal(await page.locator('.ap-daily-pager [hreflang=zh-CN]').count(),2)
  const archiveRegistration=register()
  await page.locator('.ap-nav a[href="/ai-daily"]').click()
  await archiveRegistration
  await page.clock.fastForward(31_000)
  assert.equal(await page.locator('[data-visitor-counter]').count(),0)
  assert.equal(await page.locator('.ap-nav [aria-current=page]').getAttribute('href'),'/ai-daily')
  await page.waitForSelector('.ap-daily-archive')
  assert.equal(await page.locator('.ap-daily-archive h2').count(),2)
  assert.equal(await page.locator('.ap-daily-archive li > a').first().getAttribute('href'),'/ai-daily/2026-12-02')
  assert.deepEqual(await page.locator('.ap-daily-archive header span').allTextContents(),['共 1 期','共 2 期'])
  assert.equal(await page.getByText('最新一期',{exact:true}).count(),1)
  assert.match(await page.locator('.ap-daily-row').first().innerText(),/第 3 期[\s\S]*8 条要闻[\s\S]*最新一期/)
  assert.equal(await page.locator('.ap-daily-row').first().locator('.ap-daily-picks > div').count(),2)
  await page.locator('.ap-lang a').click()
  await page.waitForURL('**/en/#ai-daily')
  assert.deepEqual(polls,[])
  for(const name of ['light','dark']){
    await page.emulateMedia({colorScheme:name})
    for(const path of ['/','/en/','/ai-daily','/ai-daily/2026-12-02']){
      await page.goto(server.origin+path)
      for(const width of [320,390,700,701,1060,1061,1280]){
        await page.setViewportSize({width,height:810})
        const actual=await page.evaluate(()=>{
          const box=s=>document.querySelector(s)?.getBoundingClientRect()
          const style=getComputedStyle(document.body)
          const lead=box('.ap-daily-lead > a')
          const more=box('.ap-daily-more')
          const directory=box('.ap-daily-toc')
          const text=box('.ap-daily-text')
          const posts=box('.ap-home-blog')
          const scene=box('.ap-scene')
          const greeting=box('.ap-intro')
          return {leadBeside:lead && more && more.left>=lead.right, leadBelow:lead && more && more.top>=lead.bottom,
            beforeApps:posts && box('#apps').top>=Math.max(box('#ai-daily').bottom,posts.bottom)-1,
            opens:posts && Math.abs(box('#ai-daily').top-box('.ap-header').bottom)<=1 && box('#ai-daily').bottom<=Math.min(scene.top,posts.top),
            greetingBelow:posts && greeting.top>=scene.bottom,
            postsBeside:posts && Math.abs(posts.top-scene.top)<=1 && posts.right<=box('.golden-trigger').left,
            postsBelow:posts && posts.top>=greeting.bottom,
            postsHeading:box('.ap-home-blog h2')?.height,
            edges:posts && ['#ai-daily','.ap-hero','.ap-grid','.ap-agent-groups','.ap-footer'].map(s=>[box(s).left,innerWidth-box(s).right]),
            headerEdges:[box('.ap-brand').left,innerWidth-box('.ap-header-end').right],
            tocBeside:directory && text && directory.right<=text.left,
            tocColumns:directory && getComputedStyle(document.querySelector('.ap-daily-toc ol')).gridTemplateColumns.split(' ').length,
            width:document.documentElement.scrollWidth,
            paper:style.backgroundColor, tokens:['copy','sun','rule','wash'].map(k=>style.getPropertyValue('--daily-'+k).trim()),
            fits:box('.ap-header-end').left>=box('.ap-brand').right &&
              (innerWidth<=700 || (box('.ap-brand').right<=box('.ap-nav').left && box('.ap-nav').right<=box('.ap-header-end').left))}
        })
        assert.equal(actual.width,width,path+' at '+width)
        assert(actual.fits,path+' header at '+width)
        assert.equal(actual.paper,name==='light'?'rgb(250, 250, 249)':'rgb(22, 23, 21)')
        assert.deepEqual(actual.tokens,name==='light'?['#40433f','#ffad57','#c8d4e7','#edf2fa']:['#d2d3cc','#ffad57','#384c70','#1f293e'])
        if(path==='/'||path==='/en/'){
          // homepage::REQ-001 and blog::US-001/AC-05: AI Daily, then the portrait group with the posts beside it or below it.
          assert.equal(await page.locator('.ap-home-post').count(),3)
          assert(actual.opens,path+' opens with AI Daily at '+width)
          assert(actual.greetingBelow,path+' greeting at '+width)
          assert(width<=700?actual.postsBelow:actual.postsBeside,path+' posts at '+width)
          assert(width<=700?actual.leadBelow:actual.leadBeside)
          assert(actual.postsHeading>20)
          // homepage::REQ-002: one left and one right edge down the page, with the same space at both sides.
          const side=actual.edges[0][0]
          assert(side>=(width<=700?20:32),path+' leaves '+side+' at '+width)
          if(width>=1280) assert(side>=96,path+' leaves '+side+' at '+width)
          const shared=width<=700||width>970?[...actual.edges,actual.headerEdges]:actual.edges
          for(const edge of shared.flat()) assert(Math.abs(edge-side)<=1,path+' edges at '+width+': '+JSON.stringify(shared))
          assert(actual.beforeApps)
        } else if(path==='/ai-daily'){
          assert.equal(await page.locator('.ap-daily-row').first().locator('.ap-daily-picks small:visible').count(),width>700?2:0)
        } else {
          assert.equal(actual.tocBeside,width>1060)
          assert.equal(actual.tocColumns,width>1060?1:2)
        }
      }
    }
  }
  await page.setViewportSize({width:1280,height:1080})
  await page.goto(server.origin+'/ai-daily/2026-11-29')
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
  await page.waitForSelector('a[href="#topic-3"][aria-current=location]')
  await page.locator('a[href="#topic-2"]').click()
  await page.waitForURL('**/2026-11-29#topic-2')
  await page.waitForSelector('a[href="#topic-2"][aria-current=location]')
  await page.locator('a[href="#topic-3"]').click()
  await page.waitForSelector('a[href="#topic-3"][aria-current=location]')
  await page.goBack()
  await page.waitForSelector('a[href="#topic-2"][aria-current=location]')
  // Include the source appendix and force the two final topics to share the last scroll position.
  const tail=await page.locator('#topic-2').evaluate(node=>document.documentElement.scrollHeight-node.getBoundingClientRect().top-scrollY)
  await page.setViewportSize({width:1280,height:Math.ceil(tail)+160})
  await page.goto(server.origin+'/ai-daily/2026-11-29#story-2')
  await page.waitForFunction(()=>window.scrollY>0 && window.scrollY+innerHeight>=document.documentElement.scrollHeight-2)
  assert.equal(await page.locator('.ap-daily-toc [aria-current=location]').getAttribute('href'),'#topic-2')
  await page.locator('.ap-lang a').click()
  await page.waitForURL('**/en/#ai-daily')
  const noScript=await browser.newContext({javaScriptEnabled:false})
  const plain=await openPage(server,noScript,'/')
  await plain.locator('#ai-daily header a').click()
  await plain.locator('main li a').first().click()
  assert.equal(await plain.locator('article').count(),8)
  assert.match(await plain.locator('article').first().innerText(),/工具支持本地测试/)
  for(const path of ['/','/en/','/ai-daily','/ai-daily/2026-12-02']){
    await page.goto(server.origin+path)
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForSelector('.ap-nav')
    for(const width of WIDTHS){
      await page.setViewportSize({width,height:810})
      const measured=await page.evaluate(()=>({inner:innerWidth,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth}))
      const error=widthProblem(measured,width)
      assert.equal(error,null,path+' — '+error)
    }
  }
  const response=await fetch(server.origin+'/sitemap-ai-daily.xml')
  assert.match(await response.text(),/https:\/\/aloongplanet.com\/ai-daily\/2026-12-02/)
})
