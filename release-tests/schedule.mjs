import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Local routine survives relaunch, runs in tray and asks once after a missed reminder',async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','routine-'))
  const executablePath=process.env.MYJARVIS_TEST_EXE
  let app,page
  async function launch(){
    app=await electron.launch({executablePath,args:['--user-data-dir='+profile,...(executablePath?[]:['.'])]})
    page=await app.firstWindow()
    page.setDefaultTimeout(9000)
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(({Notification})=>{
      globalThis.alerts=[]
      Notification.isSupported=()=>true
      Notification.prototype.show=function(){globalThis.alerts.push(this.body)}
      const Real=Date
      globalThis.Date=class extends Real{
        constructor(...args){super(...(args.length?args:[globalThis.clock??Real.now()]))}
        static now(){return globalThis.clock??Real.now()}
      }
    })
  }
  const move=async time=>app.evaluate(({powerMonitor},time)=>{
    globalThis.clock=new Date(time).getTime()
    powerMonitor.emit('resume')
  },time)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  try{
    await launch()
    await move('2090-01-01T08:00')
    await click('Routines')
    await page.getByLabel('Routine name').fill('Synthetic status')
    await page.getByLabel('Task',{exact:true}).selectOption('Project summary')
    await page.getByLabel('Repeat',{exact:true}).selectOption('Daily')
    await page.getByLabel('Request a Windows alert').check()
    await click('Approve routine')
    await page.getByText('Next 2090-01-01 09:00').waitFor()
    await app.close()
    await launch()
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close())
    // Schedule the real timer close to a minute boundary, then advance only the test clock.
    await move('2090-01-01T08:59:59.300')
    await app.evaluate(()=>{globalThis.clock=new Date('2090-01-01T09:00').getTime()})
    await new Promise(resolve=>setTimeout(resolve,1200))
    assert.equal(await app.evaluate(()=>globalThis.alerts.length),1)
    await move('2090-01-01T09:00')
    await app.evaluate(({app})=>{app.emit('second-instance',{},[])})
    await click('Routines')
    await page.getByText(/No development runs yet/).waitFor()
    assert.deepEqual(await app.evaluate(()=>globalThis.alerts),['Check Routines in Main chat for updates.'])
    await move('2090-01-02T23:00')
    await page.getByText(/Missed · Review needed/).waitFor()
    assert.equal(await app.evaluate(()=>globalThis.alerts.length),1)
    await click('Run now')
    await page.getByText('Next 2090-01-03 09:00').waitFor()
    await click('Edit')
    await page.getByLabel('Routine name').fill('Updated status')
    await click('Approve changes')
    await page.getByText('Updated status',{exact:true}).waitFor()
    await click('Pause')
    await click('Resume')
    await click('Delete')
    await click('Confirm delete')
    await page.getByText(/Updated status/).waitFor({state:'detached'})
    assert.equal((await page.evaluate(()=>window.jarvis.routines({action:'list'}))).entries.length,0)
  }finally{await app?.close()}
})
