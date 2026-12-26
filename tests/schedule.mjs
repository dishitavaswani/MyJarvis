import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {join,resolve} from 'node:path'

buildSync({entryPoints:['core/schedule.ts'],bundle:true,platform:'node',outfile:'dist/schedule.cjs'})
const {Schedule,quiet}=createRequire(import.meta.url)('../dist/schedule.cjs')
const routine={title:'Daily review',kind:'Project summary',time:'09:00',date:'2026-06-12',repeat:'Daily',missed:'Ask',notify:true}
function setup(file=':memory:'){
  const counts={runs:0,alerts:0}
  const db=new Schedule(file,()=>{counts.runs++;return 'Review 2'},()=>{counts.alerts++})
  const act=(request,date='2026-06-12T08:50')=>db.act(request,new Date(date)).entries
  const save=(values={})=>act({action:'save',routine:{...routine,...values}}).at(-1)
  const tick=date=>db.tick(new Date(date))
  return {db,counts,act,save,tick}
}
test('One occurrence survives concurrent checks, restart and a clock rollback',()=>{
  mkdirSync('.test-run',{recursive:true})
  const path=join(mkdtempSync(resolve('.test-run','schedule-')),'routines.sqlite')
  const a=setup(path),b=setup(path)
  a.save()
  assert.equal(a.tick('2026-06-12T08:59'),false)
  assert.equal(a.tick('2026-06-12T09:00:58'),true)
  for(const date of ['2026-06-12T09:00','2026-06-12T08:01','2026-06-12T09:00'])assert.equal(b.tick(date),false)
  assert.deepEqual(a.counts,{runs:1,alerts:1})
  assert.deepEqual(b.counts,{runs:0,alerts:0})
  a.db.close();b.db.close()
  const c=setup(path)
  assert.equal(c.tick('2026-06-12T09:00'),false)
  const [row]=c.act({action:'list'})
  assert.equal(row.due,'2026-06-13T09:00')
  assert.match(row.result,/Review 2/)
  c.db.close()
})
test('Multi-day missed runs coalesce and Ask waits for a single owner decision',()=>{
  const {save,act,tick,counts}=setup()
  const {id}=save()
  save({missed:'Skip'})
  save({missed:'Catch up'})
  save({missed:'Ask',repeat:'Once'})
  const later='2026-06-19T10:00'
  tick(later)
  const [pending,skip,caught,once]=act({action:'read'})
  assert.ok(pending.pending&&pending.unread)
  assert.match(skip.result,/Skipped/)
  assert.equal(caught.due,'2026-06-20T09:00')
  assert.deepEqual(counts,{runs:1,alerts:1})
  assert.equal(tick(later),false)
  act({action:'run',id},later)
  act({action:'skip',id:once.id},later)
  assert.throws(()=>act({action:'run',id},later))
  assert.equal(counts.runs,2)
  assert.equal(act({action:'list'})[3].due,'')
})
test('Quiet windows and both notification switches silence alerts but retain results',()=>{
  const settings={quietHours:true,alerts:true,start:'22:00',end:'07:00'}
  for(const [time,value] of [['21:59',false],['22:00',true],['06:59',true],['07:00',false]])
    assert.equal(quiet(settings,time),value)
  assert.equal(quiet({...settings,quietHours:false},'22:00'),false)
  assert.ok(quiet({...settings,start:'08:00',end:'09:00'},'08:30'))
  const {save,tick,act,counts}=setup()
  save({time:'22:00',repeat:'Once'})
  save({notify:false,repeat:'Once'})
  tick('2026-06-12T09:00')
  tick('2026-06-12T22:00')
  assert.ok(act({action:'list'}).every(r=>r.unread))
  save()
  act({action:'settings',settings:{...settings,alerts:false}})
  tick('2026-06-12T09:00')
  assert.deepEqual(counts,{runs:3,alerts:0})
})
test('Weekdays, pause, resume, replacement and deletion revoke future dispatch',()=>{
  const {save,tick,act,counts}=setup()
  const {id}=save({repeat:'Weekdays'})
  tick('2026-06-12T09:00')
  assert.equal(act({action:'pause',id})[0].due,'2026-06-15T09:00')
  assert.equal(tick('2026-06-15T09:00'),false)
  assert.equal(act({action:'resume',id},'2026-06-15T10:00')[0].due,'2026-06-16T09:00')
  const [row]=act({action:'save',id,routine:{...routine,time:'16:00'}},'2026-06-15T10:00')
  assert.equal(row.due,'2026-06-15T16:00')
  act({action:'delete',id})
  assert.equal(tick(row.due),false)
  assert.equal(counts.runs,1)
})
test('Only approved task kinds and valid future dates are accepted',()=>{
  const {save,act}=setup()
  for(const fields of [{kind:'shell'},{time:'25:00'},{date:'2026-02-30',repeat:'Once'},
    {repeat:'Once',date:'2026-06-01'},{missed:'automate'},{notify:1},{title:' '}])
    assert.throws(()=>save(fields))
  assert.throws(()=>act({action:'settings',settings:{quietHours:true,alerts:true,start:'08:00',end:'08:00'}}))
  assert.deepEqual(act({action:'list'}),[])
})
test('Failed Windows alert does not cause another run',()=>{
  const db=new Schedule(':memory:',()=>'',()=>{throw Error('disabled')})
  db.act({action:'save',routine:{...routine,kind:'Reminder'}},new Date('2026-06-12T08:30'))
  assert.ok(db.tick(new Date('2026-06-12T09:00')))
  assert.equal(db.tick(new Date('2026-06-12T09:00')),false)
  assert.match(db.act({action:'list'}).entries[0].result,/Reminder due/)
})
