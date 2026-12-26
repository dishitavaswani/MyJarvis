import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Desktop modes, approval, manual changes, pause, takeover and emergency stop',async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','layout-'))
  const executablePath=process.env.MYJARVIS_TEST_EXE
  const app=await electron.launch({executablePath,args:['--user-data-dir='+profile,...(executablePath?[]:['.'])]})
  try{
    const page=await app.firstWindow()
    page.setDefaultTimeout(8000)
    await page.waitForSelector('textarea:not([readonly])')
    const prefix='Jarvis '+profile.slice(-6)+' '
    await app.evaluate(({BrowserWindow,dialog,globalShortcut},prefix)=>{
      const register=globalShortcut.register.bind(globalShortcut)
      globalShortcut.register=(key,callback)=>{
        globalThis.emergency=callback
        return register(key,callback)
      }
      globalThis.samples=['Alpha','Beta'].map((name,i)=>{
        const w=new BrowserWindow({title:prefix+name,width:320,height:240,x:60+350*i,y:100,show:false})
        w.showInactive()
        return w
      })
      globalThis.prompts=[]
      dialog.showMessageBox=async(_,options)=>{
        globalThis.prompts.push(options.detail)
        return {response:globalThis.allow?1:0}
      }
    },prefix)
    const bounds=()=>app.evaluate(()=>globalThis.samples.map(w=>w.getBounds()))
    const original=await bounds()
    const click=name=>page.getByRole('button',{name,exact:true}).click()
    const panel=page.getByRole('dialog',{name:'Desktop permissions'})
    const stage=name=>panel.locator('[aria-live]').filter({hasText:name}).waitFor()
    await click('Desktop')
    async function setup(mode){
      await click('Scan windows')
      await stage('Select one')
      await panel.getByLabel('Left half').selectOption({label:prefix+'Alpha'})
      await panel.getByLabel('Right half').selectOption({label:prefix+'Beta'})
      await panel.getByLabel('Mode').selectOption(mode)
      await panel.locator('li').nth(1).waitFor()
    }
    await setup('Observe')
    await page.evaluate(()=>window.jarvis.desktop({action:'approve'}))
    assert.equal(await app.evaluate(()=>globalThis.prompts.length),0)
    await panel.getByLabel('Mode').selectOption('Assist')
    await click('Review takeover')
    await stage('Cancelled')
    assert.deepEqual(await bounds(),original)
    await app.evaluate(()=>{globalThis.allow=true})
    await click('Review takeover')
    await stage('Approve the next')
    const first=await bounds()
    assert.notDeepEqual(first[0],original[0])
    assert.deepEqual(first[1],original[1])
    assert.doesNotMatch(await app.evaluate(()=>globalThis.prompts.at(-1)),/Beta/)
    await click('Review takeover')
    await click('Pause')
    await page.waitForTimeout(1700)
    assert.deepEqual(await bounds(),first)
    await click('Resume')
    await click('Take over')
    await stage('You have control')
    await setup('Autonomous')
    await click('Review takeover')
    await stage('Running')
    assert.ok(await app.evaluate(({globalShortcut})=>globalShortcut.isRegistered('Control+Alt+Shift+J')))
    await app.evaluate(()=>globalThis.emergency())
    await stage('Stopped')
    await setup('Autonomous')
    await click('Review takeover')
    await click('Emergency stop')
    await stage('Stopped')
    await page.waitForTimeout(1700)
    assert.deepEqual(await bounds(),first)
    assert.equal(await app.evaluate(({globalShortcut})=>globalShortcut.isRegistered('Control+Alt+Shift+J')),false)
    await setup('Autonomous')
    await click('Review takeover')
    await stage('Running')
    await app.evaluate(()=>globalThis.samples[0].setBounds({x:42,y:80,width:300,height:210}))
    await stage('Window changed')
    assert.equal((await bounds())[0].x,42)
    await setup('Autonomous')
    await click('Review takeover')
    await stage('Done')
    assert.match(await app.evaluate(()=>globalThis.prompts.at(-1)),/Alpha[\s\S]+Beta/)
    const final=await bounds()
    assert.deepEqual(final[0],first[0])
    assert.ok(final[1].x>final[0].x)
    assert.notDeepEqual(final[1],original[1])
  }finally{await app.close()}
})
