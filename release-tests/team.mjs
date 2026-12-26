import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'

buildSync({entryPoints:['core/store.ts'],platform:'node',bundle:true,outfile:'dist/team-test.cjs'})
const {Chat}=createRequire(import.meta.url)('../dist/team-test.cjs')
mkdirSync('.test-run',{recursive:true})
const root=mkdtempSync(resolve('.test-run','team-'))
const folder=join(root,'site')
mkdirSync(folder)
const chat=new Chat(join(root,'chat.sqlite'))
const plan=chat.plans.approve(1,0,'Counter',folder,{
  goal:'Make a small counter. Start at zero. On button click increment by one.',
  scope:'@file app.js after index.html\n@file styles.css after index.html\n@file index.html\nHTML has button id plus with text Add and span id value with text 0. Link styles.css and load app.js using defer. JavaScript should persist the count in localStorage and restore on load.',
  architecture:'Three static browser files. No inline CSS or JS. Keep each under 20 lines.',
  exclusions:'No external resources.',
  checks:'@browser click #plus\n@browser contains #value 1\n@browser reload\n@browser contains #value 1',
  design:'Navy button on a white page.',summary:'Persistent count',questions:'None',milestones:'One page'
})
chat.plans.start(plan.project,1)
chat.coordinator.start(plan.project,1)
try{
  for(let i=0;i<900;i++){
    const run=chat.coordinator.status(plan.project)
    if(!['Planning','Queued','Checking','Coding'].includes(run.state))break
    await delay(1000)
  }
  const run=chat.coordinator.status(plan.project)
  console.log(run.state,run.detail,run.evidence,run.tasks.map(t=>[t.file,t.delegation.specialist,t.delegation.calls]))
  assert.equal(run.state,'Checked')
  assert.equal(run.tasks[0].file,'index.html')
  for(const task of run.tasks.slice(1))assert.equal(task.delegation.received[0].file,'index.html')
  assert.ok(run.tasks.find(t=>t.file==='app.js').delegation.temporary)
  assert.ok(run.evidence.some(step=>step.includes('4 approved interaction')))
}finally{await chat.coordinator.shutdown()}
