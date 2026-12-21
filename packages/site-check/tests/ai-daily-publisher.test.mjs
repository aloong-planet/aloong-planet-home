// Workerd handles fetch options and redirects. The test supplies only the external services.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {buildHome, home} from './helpers/built-home.mjs'
import {localCloud, draft, sources, answer} from '../../../apps/home/tests/helpers/ai-daily.mjs'
import {latest} from '../../../apps/home/daily/store.ts'

test('the scheduled bundle publishes through runtime fetch and refuses a redirect', async t => {
  await buildHome()
  const bundle=readFileSync(join(home,'.wrangler/daily-local/.wrangler/daily-bundle/publisher.js'),'utf8')
  const sample=await (await sources('2026-04-05').OpenAI()).text()
  const {cloud,db}=await localCloud({
    script:undefined,
    modules:[
      {type:'ESModule',path:'adapter.mjs',contents:`import worker from './publisher.mjs'
        export default {scheduled(event,env,ctx) {
          return worker.scheduled(event,{...env,AI:{async run(model,input) {
            const {reports,recent}=JSON.parse(input.messages[1].content)
            if (recent && (reports.length!==1 || reports[0].title!=='Model tooling 2026-04-05 part 0')) throw Error('Unexpected reports')
            const result=(${answer.toString()})(${JSON.stringify(draft())},input)
            return {choices:[{message:{content:JSON.stringify(result)}}]}
          }}},ctx)
        }}`},
      {type:'ESModule',path:'publisher.mjs',contents:bundle}
    ],
    outboundService:async request=>{
      if (request.url==='https://openai.com/news/rss.xml') return new Response(sample)
      if (request.url==='https://www.anthropic.com/news') return Response.redirect('https://redirect.invalid/')
      if (request.url==='https://redirect.invalid/') return new Response('<li><a href="/news/new"><h3>New</h3></a><time>Apr 5, 2026</time></li>')
      return new Response('<feed></feed>')
    }
  })
  t.after(()=>cloud.dispose())
  const runtime=await cloud.getWorker()
  const run=await runtime.scheduled({scheduledTime:Date.parse('2026-04-06T00:00:00Z')})
  assert.equal(run.outcome,'ok')
  const issue=await latest(db)
  assert.equal(issue.day,'2026-04-06')
  assert.equal(issue.body.groups[0].stories[0].url,'https://openai.com/index/tool-2026-04-05-0')
  const {outcome,sources:result}=await db.prepare('SELECT outcome,sources FROM runs').first()
  assert.equal(outcome,'published')
  assert.deepEqual(JSON.parse(result),{OpenAI:1,Anthropic:'failed','Google AI':0,'TechCrunch AI':0,'The Verge AI':0,'Simon Willison':0})
})
