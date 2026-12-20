import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home,buildHome} from './built-home.mjs'
import {localCloud,job} from '../../../../apps/home/tests/helpers/ai-daily.mjs'
import {publish} from '../../../../apps/home/daily/publisher.ts'

export async function startDaily() {
  await buildHome()
  const directory=join(home,'dist')
  const {cloud,db}=await localCloud({
    script:readFileSync(join(directory,'_worker.js'),'utf8'),
    assets:{directory,binding:'ASSETS',routerConfig:{has_user_worker:true},
      run_worker_first:JSON.parse(readFileSync(join(directory,'_routes.json'),'utf8')).include},
    d1Databases:['AI_DAILY','VISITORS']
  })
  try {
    const visitors=await cloud.getD1Database('VISITORS')
    const sql=readFileSync(join(home,'migrations/0001_visitors.sql'),'utf8')
    await visitors.exec(sql.replace(/^--.*$/gm,'').replaceAll(/\s+/g,' ').replaceAll(';',';\n').trim())
    const origin=(await cloud.ready).origin
    return {cloud,origin,db,async add(day,size,data) {
      const result=await publish(...job(db,day,size,data))
      if(result.outcome!=='published') throw Error(result.outcome)
    }}
  } catch(error) {await cloud.dispose();throw error}
}
