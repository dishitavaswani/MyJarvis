import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Main conversations isolate prompts, restore drafts, reopen from search and survive restart',async()=>{
  const profile=mkdtempSync(resolve('.test-run','threads-'))
  let app,page
  const launch=async()=>{
    const executablePath=process.env.MYJARVIS_TEST_EXE
    app=await electron.launch({executablePath,args:['--user-data-dir='+profile,'--use-fake-device-for-media-stream',...(executablePath?[]:['.'])]})
    page=await app.firstWindow()
    page.setDefaultTimeout(10000)
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(()=>{
      const original=globalThis.fetch
      globalThis.fetch=(url,opts)=>{
        if(!String(url).endsWith('/chat'))return original(url,opts)
        globalThis.promptLog=JSON.parse(opts.body).messages
        return Response.json({message:{content:'Recorded.'}})
      }
    })
  }
  const click=name=>page.getByRole('button',{name,exact:true}).first().click()
  const box=()=>page.getByLabel('Message',{exact:true})
  const expectDraft=text=>page.waitForFunction(t=>document.querySelector('textarea:not([readonly])')?.value===t,text)
  const send=async text=>{
    await box().fill(text)
    await box().press('Enter')
    await page.locator('.assistant').waitFor()
  }
  try{
    await launch()
    await click('Mute')
    await send('copper notebook')
    await box().fill('unfinished first')
    await click('New chat')
    await expectDraft('')
    assert.equal(await page.locator('article').count(),0)
    await send('copper lamp')
    assert.doesNotMatch(JSON.stringify(await app.evaluate(()=>globalThis.promptLog)),/notebook/)
    await box().fill('unfinished second')
    await app.close()
    await launch()
    await expectDraft('unfinished second')
    await click('Search')
    await page.locator('dialog[open] input').fill('notebook')
    await page.locator('dialog[open] form button').click()
    await page.locator('dialog[open] .entry').click()
    await expectDraft('unfinished first')
    await page.locator('.selected').waitFor()
    await page.getByLabel('Active chat').selectOption('thread-2')
    await expectDraft('unfinished second')
    assert.equal(await page.locator('.assistant').count(),1)
    assert.equal((await page.evaluate(()=>window.jarvis.projects())).length,1)
  }finally{await app?.close()}
})
