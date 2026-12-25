import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {createRequire} from 'node:module'
import {setTimeout as delay} from 'node:timers/promises'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright-core'

const require=createRequire(import.meta.url)
buildSync({entryPoints:['core/store.ts','core/coordinator.ts','core/preset.ts'],platform:'node',bundle:true,outdir:'dist/tracker-test'})
const {Chat}=require('../dist/tracker-test/store.js')
const {Coordinator}=require('../dist/tracker-test/coordinator.js')

test('Preview, reopen, first approval, automatic update and owner conflict', {timeout:120000},async()=>{
  mkdirSync('.test-run',{recursive:true})
  const folder=mkdtempSync(resolve('.test-run','tracker-'))
  const path=join(folder,'coordinator.sqlite')
  const chat=new Chat(path)
  const project=chat.create('Tracker')
  const {tracker:blueprint}=require('../dist/tracker-test/preset.js')
  const workers={propose:async()=>':root{--accent:#154634}',verify:async()=>''}
  function reopen(){return new Coordinator(new DatabaseSync(path),chat.plans,workers)}
  let manager=reopen()
  const browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage()
  page.setDefaultTimeout(5000)
  async function start(revision){
    chat.plans.approve(project,revision-1,'Tracker',folder,{...blueprint,design:'Teal version '+revision})
    chat.plans.start(project,revision)
    manager.start(project,revision)
    await assert.rejects(manager.review(project,revision))
    for(let i=0;i<400;i++){
      const run=manager.status(project)
      if(['Review','Applied','Conflict','Blocked'].includes(run.state))return run
      await delay(100)
    }
    throw Error('Walkthrough did not finish')
  }
  let preview
  async function open(url){
    preview=url
    await page.goto(url)
    await page.getByText('You’re caught up.').waitFor()
  }
  try{
    const run=await start(1)
    assert.equal(run.state,'Review',run.detail)
    assert.equal(run.evidence.length,4)
    await assert.rejects(manager.review(project,1))
    await manager.review(project,1,open)
    assert.equal(await page.locator('#jobs article').count(),0)
    const first=preview
    await manager.review(project,1,open)
    assert.equal(preview,first)
    await page.getByText('+ Add job').click()
    await page.getByLabel('Company').fill('Personal fixture')
    await page.getByLabel('Role').fill('Developer')
    await page.getByText('Save job').click()
    await page.getByText('Personal fixture').waitFor()
    const response=await fetch(preview+'jobs',{method:'POST',headers:{origin:'https://example.org','content-type':'application/json'},body:'{}'})
    assert.equal(response.status,403)
    await manager.preview.stop()
    manager=reopen()
    await manager.review(project,1,open)
    await page.getByText('Personal fixture').waitFor()
    assert.equal(existsSync(join(folder,'Jarvis-tracker-'+project,'v1')),false)
    const applied=await manager.review(project,1)
    assert.equal(applied.state,'Applied')
    assert.equal(readFileSync(join(applied.applied,'app.js'),'utf8'),run.working['app.js'])
    await manager.preview.stop()
    const next=await start(2)
    assert.equal(next.state,'Applied',next.detail)
    await manager.review(project,2,open)
    await page.getByText('Personal fixture').waitFor()
    const owner=join(next.applied,'styles.css')
    writeFileSync(owner,'/* personal changes */')
    const conflict=await start(3)
    assert.equal(conflict.state,'Conflict')
    assert.equal(conflict.conflicts['styles.css'],'/* personal changes */')
    assert.equal(readFileSync(owner,'utf8'),'/* personal changes */')
    await assert.rejects(manager.review(project,3))
    assert.equal(existsSync(join(folder,'Jarvis-tracker-'+project,'v3')),false)
  }finally{
    await browser.close()
    await manager.preview.stop()
  }
})
