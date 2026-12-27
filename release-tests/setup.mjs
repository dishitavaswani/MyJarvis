import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {_electron as electron} from 'playwright-core'

const executablePath=process.env.MYJARVIS_TEST_EXE
mkdirSync('.test-run',{recursive:true})
for(const offline of [true,false])test(offline?'Offline setup and consent boundary':'Live local reply and voice preferences',async()=>{
  const profile=mkdtempSync(resolve('.test-run','setup-'))
  const launch=()=>electron.launch({executablePath,args:['--user-data-dir='+profile,'--setup',...(executablePath?[]:['.'])]})
  let app=await launch()
  try{
    const page=await app.firstWindow()
    page.setDefaultTimeout(20000)
    await page.waitForSelector('article')
    assert.equal(await page.locator('article').count(),9)
    assert.ok(!existsSync(join(profile,'chat.sqlite')))
    assert.equal(await page.locator('input:checked').count(),0)
    await app.evaluate(({dialog},offline)=>{
      globalThis.prompts=0
      dialog.showMessageBox=async()=>{globalThis.prompts++;return {response:0}}
      if(offline)globalThis.fetch=async()=>{throw Error('offline')}
    },offline)
    if(offline){
      await page.locator('#scan').click()
      await page.getByText('Start Ollama first').first().waitFor()
      assert.ok(await page.locator('#test').isDisabled())
      await page.locator('#login').check()
      await page.locator('#finish').click()
      await page.getByText(/leave startup unchecked/).waitFor()
      await page.locator('#login').uncheck()
      await app.evaluate(()=>{
        globalThis.fetch=async url=>{
          if(!url.endsWith('/tags'))throw Error('Unexpected request')
          return Response.json({models:[]})
        }
      })
      await page.locator('#scan').click()
      await page.getByRole('button',{name:'Download qwen3.5:2b'}).click()
      await page.waitForFunction(()=>!document.querySelector('#scan').disabled)
      assert.equal(await app.evaluate(()=>globalThis.prompts),1)
    }else{
      await page.locator('#test').click()
      await page.getByText(/Local reply received/).waitFor({timeout:185000})
      await page.locator('#voice').check()
      await page.locator('#mic').check()
    }
    await page.screenshot({path:join(profile,'setup.png')})
    const main=app.waitForEvent('window',{timeout:20000})
    await page.locator('#finish').click().catch(()=>{})
    const chat=await main
    await chat.waitForSelector('textarea:not([readonly])')
    assert.equal(await chat.getByLabel('Hold to talk').isDisabled(),offline)
    await chat.getByLabel(offline?'Unmute':'Mute',{exact:true}).waitFor()
    await app.close()
    app=await launch()
    await (await app.firstWindow()).waitForSelector('textarea:not([readonly])',{timeout:15000})
  }finally{await app.close()}
})

test('Closing the wizard leaves the first-run profile uninitialized',async()=>{
  const profile=mkdtempSync(resolve('.test-run','cancel-'))
  const app=await electron.launch({executablePath,args:['--user-data-dir='+profile,'--setup',...(executablePath?[]:['.'])]})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('article',{timeout:20000})
    const closed=app.waitForEvent('close',{timeout:15000})
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close())
    await closed
    assert.ok(!existsSync(join(profile,'chat.sqlite')))
  }finally{await app.close().catch(()=>{})}
})
