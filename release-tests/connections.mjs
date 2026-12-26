import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Account consent and disconnection using a synthetic Google account',{timeout:90000},async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','connection-window-'))
  const executablePath=process.env.MYJARVIS_TEST_EXE
  const app=await electron.launch({executablePath,args:['--user-data-dir='+profile,...(executablePath?[]:['.'])]})
  try{
    const page=await app.firstWindow()
    page.setDefaultTimeout(10000)
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(({shell})=>{
      const original=globalThis.fetch
      shell.openExternal=async url=>{
        const parsed=new URL(url)
        if(parsed.origin!=='https://accounts.google.com')throw Error('unexpected service')
        const callback=new URL(parsed.searchParams.get('redirect_uri'))
        if(callback.hostname!=='127.0.0.1')throw Error('unexpected callback')
        callback.searchParams.set('state',parsed.searchParams.get('state'))
        callback.searchParams.set('code','sample')
        await original(callback)
      }
      globalThis.fetch=async(url,init)=>{
        if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'dummy-test-only',expires_in:3600})
        if(url==='https://openidconnect.googleapis.com/v1/userinfo')return Response.json({sub:'sample-id',email:'demo@example.invalid'})
        if(url.startsWith('https://gmail.googleapis.com/')&&init.headers.Authorization==='Bearer dummy-test-only')
          return Response.json({messagesUnread:7})
        if(url.startsWith('http://127.0.0.1:11434/'))return original(url,init)
        throw Error('Unexpected network call')
      }
    })
    const click=name=>page.getByRole('button',{name,exact:true}).click()
    await click('Connections')
    const dialog=page.getByRole('dialog',{name:'Connections'})
    await dialog.getByLabel('Provider').selectOption('LinkedIn')
    await dialog.getByText(/Profile editing, messaging/).waitFor()
    await dialog.getByLabel('Provider').selectOption('Google')
    await dialog.getByLabel('OAuth client ID').fill('demo.apps.googleusercontent.com')
    await dialog.getByLabel('Read unread inbox count').check()
    await dialog.getByLabel('List upcoming primary calendar events').check()
    await click('Sign in with Google')
    await dialog.getByText(/demo@example.invalid/).waitFor()
    assert.equal(await dialog.getByRole('button',{name:'Read unread inbox count'}).count(),0)
    await click('Save access on this PC')
    await click('Read unread inbox count')
    await dialog.getByText('7 unread inbox messages').waitFor()
    await click('Revoke List upcoming primary calendar events')
    await dialog.getByRole('button',{name:'List upcoming primary calendar events',exact:true}).waitFor({state:'hidden'})
    const info=await page.evaluate(()=>window.jarvis.connections({action:'list'}))
    assert.deepEqual(info.items[0].rights,['inbox'])
    assert.ok(!JSON.stringify(info).includes('dummy-test-only'))
    assert.ok(!readFileSync(join(profile,'chat.sqlite')).includes('dummy-test-only'))
    await click('Disconnect Google')
    await dialog.getByText(/demo@example.invalid/).waitFor({state:'hidden'})
    await click('Close')
    assert.equal(await page.evaluate(async()=>{
      await window.jarvis.create('Project')
      try{await window.jarvis.connections({action:'list'});return false}catch{return true}
    }),true)
  }finally{
    try{
      const page=await app.firstWindow()
      await page.evaluate(async()=>{
        await window.jarvis.open(1)
        const result=await window.jarvis.connections({action:'list'})
        for(const item of result.items)await window.jarvis.connections({action:'disconnect',id:item.id})
      })
    }finally{await app.close()}
  }
})
