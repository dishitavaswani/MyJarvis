import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,writeFileSync,readdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {_electron as electron} from 'playwright-core'

const blueprint={goal:'Track applications',scope:'Jobs and follow-ups',exclusions:'No external accounts',
  architecture:'Local SQLite',design:'List due jobs first',milestones:'Form, then reminders',
  checks:'Reopen and verify status',summary:'Use local storage for privacy',questions:'None'}
function fixture(){
  mkdirSync('.test-run',{recursive:true})
  return mkdtempSync(resolve('.test-run','plans-'))
}

test('Gate checks persist and bind the current plan, folder and exact document contents',async()=>{
  const folder=fixture()
  const outfile=join(folder,'store.mjs')
  await build({entryPoints:['core/store.ts'],platform:'node',format:'esm',bundle:true,outfile})
  const {Chat}=await import(pathToFileURL(outfile).href)
  const path=join(folder,'test.sqlite')
  const db=new Chat(path)
  const id=db.create('Tracker')
  const plans=db.plans
  assert.throws(()=>plans.start(id,1))
  assert.throws(()=>plans.requireDevelopment(id,1))
  writeFileSync(join(folder,'AGENTS.md'),'owner')
  const first=plans.approve(id,0,'Tracker',folder,blueprint)
  assert.equal(readFileSync(join(folder,'AGENTS.md'),'utf8'),'owner')
  assert.equal(readdirSync(first.directory).length,6)
  assert.throws(()=>plans.requireDevelopment(id,1))
  assert.throws(()=>plans.approve(id,0,'Tracker',folder,blueprint))
  assert.throws(()=>plans.start(1,1))
  plans.start(id,1)
  assert.ok(new Chat(path).plans.requireDevelopment(id,1).started)
  const next=plans.approve(id,1,'Tracker',folder,{...blueprint,scope:'Add notes'})
  assert.throws(()=>plans.requireDevelopment(id,1))
  assert.throws(()=>plans.requireDevelopment(id,2))
  assert.throws(()=>plans.start(id,1))
  writeFileSync(join(next.directory,'PRD.md'),'manual edits')
  assert.throws(()=>plans.start(id,2))
  assert.equal(plans.current(id).started,null)
  assert.equal(db.search(id,'notes').length,1)
})

test('Main chat review, separate start and all three amendment decisions',async()=>{
  const folder=fixture()
  const app=await electron.launch({args:['--user-data-dir='+fixture(),'.']})
  try{
    const page=await app.firstWindow()
    page.setDefaultTimeout(6000)
    await app.evaluate(({dialog},{folder,blueprint})=>{
      dialog.showOpenDialog=async()=>({filePaths:[folder],canceled:false})
      const original=globalThis.fetch
      globalThis.fetch=(url,opts)=>{
        if(!String(url).endsWith('/chat'))return original(url,opts)
        const request=JSON.parse(opts.body)
        if(request.format?.type==='array')return Response.json({message:{content:'[]'}})
        const content=request.format?JSON.stringify(blueprint):'Change SQLite and the form. Test saved notes.'
        return Response.json({message:{content}})
      }
    },{folder,blueprint})
    const click=name=>page.getByRole('button',{name,exact:true}).click()
    await page.waitForSelector('textarea:not([readonly])')
    await click('Mute')
    await page.getByLabel('Message',{exact:true}).fill('Private brainstorming only')
    await page.getByLabel('Message',{exact:true}).press('Enter')
    await page.waitForSelector('.assistant')
    await click('Plan')
    await page.getByLabel('Project name').fill('Tracker')
    await click('Draft from chat')
    await click('Choose folder')
    await page.getByLabel('Handoff summary').fill('Reviewed transfer')
    assert.equal(readdirSync(folder).length,0)
    await click('Approve plan')
    await page.getByRole('heading',{name:'Approved plan v'}).waitFor()
    await page.waitForFunction(()=>document.querySelector('select').value==='2')
    assert.match(await page.locator('article').innerText(),/Reviewed transfer/)
    assert.doesNotMatch(await page.locator('article').innerText(),/Private brainstorming/)
    assert.equal(await page.locator('details').count(),6)
    assert.ok(await page.getByText('Start development').isDisabled())
    await page.getByRole('checkbox').check()
    await click('Start development')
    await page.getByText(/Development authorized/).waitFor()
    await click('Close')
    await click('Activity')
    await page.getByText(/Unsupported assignment/).waitFor()
    await click('Close')
    await click('Plan')
    async function change(text,choice){
      await page.getByLabel('Change request').fill(text)
      await click('Show impact')
      await page.getByText(/Test saved notes/).last().waitFor()
      await click(choice)
    }
    await change('Add export','Discard')
    await change('Add notes','Save for later')
    await click('Close')
    await click('Plan')
    await click('Add notes')
    await click('Show impact')
    await click('Add to current plan')
    await page.getByLabel(/^checks$/i).fill('Reopen saved notes')
    await click('Approve amendment')
    await page.getByRole('heading',{name:'Approved plan v'}).waitFor()
    assert.equal(readdirSync(folder).length,2)
    assert.equal(await page.locator('details').count(),6)
    assert.equal(await page.getByRole('checkbox').isChecked(),false)
    assert.doesNotMatch(await page.locator('dialog[open]').innerText(),/Add export|Saved for later/)
    await assert.rejects(page.evaluate(()=>window.jarvis.start(2,1)))
    await assert.rejects(page.evaluate(()=>window.jarvis.start(3,2)))
  }finally{await app.close()}
})
