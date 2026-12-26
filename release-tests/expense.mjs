import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {mkdirSync,mkdtempSync,readdirSync,existsSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'

const require=createRequire(import.meta.url)
buildSync({entryPoints:['core/store.ts'],platform:'node',bundle:true,outfile:'dist/expense-test.cjs'})
const {Chat}=require('../dist/expense-test.cjs')
mkdirSync('.test-run',{recursive:true})
const root=mkdtempSync(resolve('.test-run','expense-'))
console.log(root)
const folder=join(root,'site')
mkdirSync(folder)
const db=join(root,'chat.sqlite')
const chat=new Chat(db)
assert.deepEqual(readdirSync(folder),[])
const plan=chat.plans.approve(1,0,'Expenses',folder,{
  goal:'Create a personal expense tracker. Add a description and amount, list expenses and show a running total. Persist all entries in localStorage and restore on page load.',
  scope:'@file index.html\nExactly one file index.html containing inline styles and inline JavaScript. Inputs with IDs description and amount. Button type button with id add. Render entries into id entries and numeric sum with two decimals into id total. Use textContent for user data. Keep purchases in an array. Save JSON immediately on each addition. Render from the array and sum amounts in cents. Reject blank and nonpositive amounts. Convert the numeric input with Number, check Number.isFinite and round to integer cents with Math.round before saving. Use accessible labels.',
  architecture:'Standalone HTML document with localStorage. Use DOM methods, no imports.',
  exclusions:'No server, frameworks, network, form submission or additional files.',
  checks:'Add two purchases, show both descriptions and total after reload. Do not save negative or missing amounts.\n@browser fill #description Missing\n@browser click #add\n@browser contains #total 0.00\n@browser fill #description Train\n@browser fill #amount 12.25\n@browser click #add\n@browser fill #description Tea\n@browser fill #amount 3.50\n@browser click #add\n@browser contains #total 15.75\n@browser reload\n@browser contains #entries Train\n@browser contains #entries Tea\n@browser contains #total 15.75',
  design:'Keep under 60 lines. Compact accessible labels, navy heading, teal button, light background.',
  summary:'Local expense list with a persistent total.',questions:'None',milestones:'One working page'
})
const project=plan.project
chat.plans.start(project,1)
chat.coordinator.start(project,1)
for(let i=0;i<720;i++){
  const run=chat.coordinator.status(project)
  if(['Checked','Review','Exhausted','Blocked','Conflict'].includes(run.state))break
  await delay(1000)
}
const run=chat.coordinator.status(project)
console.log(run.state,run.detail,run.evidence)
assert.ok(['Checked','Review'].includes(run.state))
assert.deepEqual(run.tasks.map(t=>t.file),['index.html'])
assert.ok(run.reviewable)
assert.ok(run.evidence.some(step=>step.includes('approved interaction')))
const source=join(folder,'index.html')
assert.equal(existsSync(source),false)
await assert.rejects(chat.coordinator.review(project,1),/Open/)
async function preview(manager){
  await manager.review(project,1,async()=>assert.fail('Unexpected external server'))
  const page=manager.site.page
  page.setDefaultTimeout(5000)
  return page
}
let manager=chat.coordinator
try{
  const page=await preview(manager)
  assert.doesNotMatch(await page.locator('#entries').innerText(),/Train|Tea/)
  async function purchase(description,amount){
    await page.locator('#description').fill(description)
    await page.locator('#amount').fill(amount)
    await page.locator('#add').click()
  }
  await purchase('Lunch','7.25')
  await purchase('Bus','2.50')
  await purchase('Invalid','-9')
  await purchase('Invalid','')
  assert.match(await page.locator('#total').innerText(),/9\.75/)
  assert.doesNotMatch(await page.locator('#entries').innerText(),/Invalid/)
  await page.reload()
  assert.match(await page.locator('#entries').innerText(),/Lunch/)
  await manager.shutdown()
  manager=new Chat(db).coordinator
  const reopened=await preview(manager)
  assert.match(await reopened.locator('#total').innerText(),/9\.75/)
  assert.match(await reopened.locator('#entries').innerText(),/Bus/)
  const applied=await manager.review(project,1)
  assert.equal(applied.state,'Applied')
  const output=join(applied.applied,'index.html')
  assert.equal(readFileSync(output,'utf8'),run.working['index.html'])
  assert.equal(existsSync(source),false)
  console.log('Review, clean preview, reload, restart, input validation and versioned application passed')
}finally{await manager.shutdown()}
