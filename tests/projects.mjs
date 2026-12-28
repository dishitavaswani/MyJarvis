import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {_electron as electron} from 'playwright-core'
import {build} from 'esbuild'

function profile(){
  mkdirSync('.test-run',{recursive:true})
  return mkdtempSync(resolve('.test-run','projects-'))
}

test('Migrate old drafts, bind worker retrieval and retire earlier paraphrases',async()=>{
  const folder=profile()
  const path=join(folder,'chat.sqlite')
  const legacy=new DatabaseSync(path)
  legacy.exec(`CREATE TABLE messages(id INTEGER PRIMARY KEY, role TEXT, content TEXT, time INTEGER);
    CREATE TABLE settings(id INTEGER PRIMARY KEY, draft TEXT, muted INTEGER);
    INSERT INTO settings VALUES(1,'unfinished',1);
    INSERT INTO messages VALUES(1,'user','I live in Lima',100),(2,'assistant','Based in Peru',110)`)
  legacy.close()
  const outfile=join(folder,'store.mjs')
  await build({entryPoints:['core/store.ts'],platform:'node',format:'esm',bundle:true,outfile})
  const {Chat}=await import('../.test-run/'+folder.split(/[\\/]/).at(-1)+'/store.mjs')
  const db=new Chat(path)
  assert.equal(db.load(1).draft,'unfinished')
  assert.equal(db.load(1).muted,true)
  assert.equal(db.load(1).messages.length,2)
  db.switchThread(null)
  assert.equal(db.load(1).draft,'')
  assert.equal(db.load(1).messages.length,0)
  assert.deepEqual(db.forChat(1,'Lima').messages,[])
  assert.equal(db.search(1,'Lima').length,1)
  db.save(1,'separate draft')
  assert.throws(()=>db.switchThread(999))
  assert.equal(db.load(1).draft,'separate draft')
  db.openSource(1)
  assert.equal(db.load(1).draft,'unfinished')
  db.remember('Lima',1)
  const first=db.create('North')
  const second=db.create('South')
  assert.equal(db.projectProgress(first,'status'),undefined)
  const original=db.coordinator.status
  db.coordinator.status=id=>id===first?{state:'Coding',revision:2,index:1,tasks:[{},{}],detail:'Styling - styles.css'}:undefined
  try{
    assert.match(db.projectProgress(1,'What is the status of North?'),/North .*Coding.*1 of 2.*styles.css/)
    assert.match(db.projectProgress(first,'project status'),/North/)
    for(const [scope,question] of [[1,'status'],[1,'status of Nor'],[second,'status of North'],
      [first,'status of South'],[first,'status and change the plan'],[first,'explain HTTP status']]){
      assert.equal(db.projectProgress(scope,question),undefined)
    }
  }finally{db.coordinator.status=original}
  db.complete(first,'tracking copper','summary: resident of the Peruvian capital',[])
  db.complete(second,'tracking gold','status: working in Peru',[])
  const worker=db.forWorker(first)
  assert.throws(()=>db.forWorker(1))
  assert.throws(()=>db.forWorker(900))
  assert.throws(()=>db.complete(first,'test','test',[{id:5}]))
  assert.equal(db.load(first).messages.length,2)
  assert.throws(()=>db.remember('foreign',3))
  const ask='tracking copper gold'
  assert.match(JSON.stringify(worker.context(ask)),/copper/)
  assert.doesNotMatch(JSON.stringify(worker.context(ask)),/gold|Lima|South/)
  assert.doesNotMatch(JSON.stringify(db.forWorker(second).context(ask)),/copper|Lima|North/)
  assert.equal(db.search(first,ask).length,1)
  assert.equal(db.search(1,ask).length,2)
  assert.equal(db.forChat(1,'North South').sources.length,2)
  db.revise(1,'Madrid')
  assert.match(JSON.stringify(db.forChat(1,ask)),/Madrid/)
  assert.doesNotMatch(JSON.stringify(db.forChat(1,ask)),/Lima|Peru/)
  assert.equal(db.search(1,'Peruvian Peru Lima').length,0)
  db.complete(1,'Where am I?','Spain is your home',[])
  db.revise(1,null)
  const reopened=new Chat(path)
  assert.ok(reopened.projects().every(project=>project.excerpt===null))
  for(const id of [1,first,second]){
    assert.equal(reopened.search(id,'Spain Madrid home Peru Lima Peruvian').length,0)
    assert.deepEqual(reopened.forChat(id,'Where am I?').messages,[])
    assert.ok(reopened.load(id).messages.length)
  }
  assert.deepEqual(worker.context(ask).messages,[])
  assert.deepEqual(reopened.facts(),[])
  reopened.complete(first,'tracking silver','updated',[])
  assert.equal(reopened.search(1,'silver').length,1)
  assert.equal(reopened.search(second,'silver').length,0)
})

test('Project navigation, sources, memory and restart in Electron', {timeout:90000},async()=>{
  const dir=profile()
  const launch=async()=>{
    const app=await electron.launch({args:['--user-data-dir='+dir,'.']})
    const page=await app.firstWindow()
    page.setDefaultTimeout(7000)
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(()=>{
      const fetch=globalThis.fetch
      globalThis.prompts=[]
      globalThis.fetch=(url,init)=>{
        if(!String(url).endsWith('/chat'))return fetch(url,init)
        const {messages}=JSON.parse(init.body)
        globalThis.prompts.push(JSON.stringify(messages))
        return Response.json({message:{content:'Recorded.'}})
      }
    })
    return {app,page}
  }
  let {app,page}=await launch()
  const click=name=>page.getByRole('button',{name,exact:true}).first().click()
  const scope=id=>page.getByLabel('Active chat').selectOption(String(id))
  async function send(text){
    const box=page.locator('textarea')
    await box.fill(text)
    await box.press('Enter')
    await page.waitForFunction(()=>document.querySelector('textarea').value===''&&!document.querySelector('[aria-busy="true"]'))
  }
  async function fill(value){
    await page.locator('dialog[open] input').fill(value)
    await page.locator('dialog[open] form button').click()
  }
  try{
    await click('Mute')
    await send('My favourite tea is jasmine')
    await click('Save fact')
    await fill('jasmine')
    await click('Original message')
    await page.waitForSelector('.selected')
    for(const project of ['Amber','Cobalt']){
      await click('New project')
      await fill(project)
      await page.waitForFunction(name=>document.querySelector('select').selectedOptions[0].text===name,project)
      await send('milestone '+project)
      await page.locator('textarea').fill('Draft '+project)
      await click('Search')
      await fill('milestone')
      await page.getByText('1 matches').waitFor()
      assert.equal(await page.locator('dialog[open] .entry').count(),1)
      await click('Close')
    }
    const prompts=await app.evaluate(()=>globalThis.prompts)
    assert.doesNotMatch(prompts[2],/Amber|jasmine/)
    await scope(1)
    await click('Search')
    await fill('milestone')
    await page.getByText('2 matches').waitFor()
    await page.locator('dialog[open] .entry').filter({hasText:'Amber'}).click()
    await page.waitForSelector('.selected')
    assert.equal(await page.locator('textarea').inputValue(),'Draft Amber')
    await scope(1)
    await send('Update Amber and Cobalt')
    const prompt=await app.evaluate(()=>globalThis.prompts.at(-1))
    assert.match(prompt,/Amber/)
    assert.match(prompt,/Cobalt/)
    assert.match(prompt,/jasmine/)
    await page.locator('.source').first().click()
    await page.waitForSelector('.selected')
    await scope(1)
    await click('Last activity')
    await page.locator('dialog[open] .entry').filter({hasText:'Recorded.'}).first().waitFor()
    assert.equal(await page.locator('dialog[open] .entry').count(),2)
    await click('Close')
    await click('Memory')
    await click('Edit')
    await fill('oolong')
    await page.locator('dialog[open] .entry').filter({hasText:'oolong'}).waitFor()
    await click('Forget')
    await click('Confirm forget')
    await page.getByText('Add fact').waitFor()
    await click('Close')
    await app.close()
    ;({app,page}=await launch())
    await send('What tea do I prefer?')
    assert.equal(await page.getByText('Excluded from search and recall').count(),4)
    assert.doesNotMatch(await app.evaluate(()=>globalThis.prompts[0]),/jasmine|oolong/)
    await scope(3)
    await page.waitForFunction(()=>document.querySelector('textarea').value==='Draft Cobalt')
    await assert.rejects(page.evaluate(()=>window.jarvis.facts()))
    assert.equal(await page.locator('article').count(),2)
  }finally{await app.close()}
})
