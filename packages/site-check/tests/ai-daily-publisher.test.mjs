import {test} from 'node:test'
import assert from 'node:assert/strict'
import {startDaily} from './helpers/daily-site.mjs'
import {bodyFor,endpoint,signed} from '../../../apps/home/tests/helpers/ai-daily.mjs'

test('the Pages bundle updates every reading surface after a signed push without a rebuild',async t=>{
  const {cloud,origin,db}=await startDaily()
  t.after(()=>cloud.dispose())
  const day='2026-04-06', path='/ai-daily/'+day
  const body=bodyFor(day,2)
  const send=seq=>cloud.dispatchFetch(endpoint,signed({seq,day,body}))
  assert.equal((await send(1)).status,201)
  body.title='官网收到新版日报'
  body.titleEn='Updated issue'
  const changed=await send(2)
  assert.equal(changed.status,200)
  const receipt=await changed.json()
  assert.equal(receipt.revision,2)
  assert.equal(receipt.number,1)
  for (const [route,copy] of [['/',body.title],['/en/',body.titleEn],['/ai-daily',body.title],
    [path,body.title],['/sitemap-ai-daily.xml',receipt.modified]]) {
    const res=await fetch(origin+route)
    assert.equal(res.status,200)
    const text=await res.text()
    assert(text.includes(copy),route)
    assert(text.includes(path),route)
    if(route===path) {
      assert(text.includes('https://aloongplanet.com'+path))
      assert(text.includes(receipt.published))
      assert(text.includes(receipt.modified))
    }
  }
  assert.equal((await db.prepare('SELECT count(*) AS count FROM editions').first()).count,2)
  assert.equal((await db.prepare('SELECT count(*) AS count FROM current_editions').first()).count,1)
})
