import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Main chat consent, manual sync, selected snapshot and removal in the desktop app',{timeout:120000},async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','storage-window-'))
  const file=join(profile,'sample.txt')
  writeFileSync(file,'example')
  const executablePath=process.env.MYJARVIS_TEST_EXE
  const app=await electron.launch({executablePath,args:['--user-data-dir='+profile,...(executablePath?[]:['.'])]})
  try{
    const page=await app.firstWindow()
    page.setDefaultTimeout(12000)
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(({dialog},file)=>{
      const original=globalThis.fetch
      globalThis.sent=[]
      dialog.showOpenDialog=async()=>({filePaths:[file],canceled:false})
      dialog.showMessageBox=async()=>({response:1})
      globalThis.fetch=async(url,options)=>{
        if(url.endsWith('/chat'))return Response.json({message:{content:'Okay.'}})
        if(url.endsWith('/auth/v1/user'))return Response.json({id:'owner'})
        if(url.includes('/rest/v1/jarvis_memories')){
          if(options.method==='GET')return Response.json(globalThis.sent.slice(-1))
          const body=JSON.parse(options.body)
          globalThis.sent.push(body)
          return Response.json([body])
        }
        if(url.includes('www.googleapis.com'))throw Error('Drive must stay offline')
        return original(url,options)
      }
    },file)
    const click=name=>page.getByRole('button',{name,exact:true}).first().click()
    await click('Mute')
    const input=page.getByLabel('Message',{exact:true})
    await input.fill('I prefer Earl Grey')
    await input.press('Enter')
    await page.getByText(/Suggested memory/).waitFor()
    assert.deepEqual(await page.evaluate(()=>window.jarvis.facts()),[])
    await click('Save fact')
    await page.getByRole('dialog',{name:'Save fact'}).getByRole('button',{name:'Save fact'}).click()
    await page.getByText('Add fact').waitFor()
    await click('Close')
    await click('Storage')
    await click('Queue for Supabase')
    await click('Cancel')
    await click('Queue for Supabase')
    await click('Confirm')
    await click('Select file')
    await page.getByText(/sample.txt/).waitFor()
    await page.getByText('Connect a temporary session').click()
    await page.getByLabel('Project reference').fill('abcdefghijk')
    await page.getByLabel('Publishable key').fill('sb_publishable_fixture')
    await page.getByLabel('User access token').fill('fixture-session-1234')
    await click('Connect Supabase')
    await page.getByText(/abcdefghijk\/owner/).waitFor()
    assert.deepEqual(await app.evaluate(()=>globalThis.sent),[])
    await click('Sync now')
    await click('Confirm')
    await page.getByText(/Synced ·/).waitFor()
    assert.equal(await app.evaluate(()=>globalThis.sent[0].text),'I prefer Earl Grey')
    await click('Remove snapshot')
    await click('Confirm')
    await page.getByText(/sample.txt/).waitFor({state:'hidden'})
    assert.equal(readFileSync(file,'utf8'),'example')
    await click('Close')
    await click('Memory')
    await click('Forget')
    await click('Confirm forget')
    await page.getByText('Add fact').waitFor()
    await click('Close')
    await click('Storage')
    await page.getByText(/Removing ·/).waitFor()
    await click('Sync now')
    await click('Confirm')
    await page.getByText(/Removing ·/).waitFor({state:'hidden'})
    await page.waitForFunction(()=>!document.querySelector('dialog[open] fieldset')?.disabled)
    assert.equal(await app.evaluate(()=>globalThis.sent.at(-1).text),null)
    await click('Disconnect sessions')
    assert.equal(readFileSync(join(profile,'chat.sqlite')).includes('fixture-session-1234'),false)
    await click('Close')
    const hidden=await page.evaluate(async()=>{
      await window.jarvis.create('Project')
      try{await window.jarvis.storage({action:'status'});return false}catch{return true}
    })
    assert.ok(hidden)
  }finally{await app.close()}
})
