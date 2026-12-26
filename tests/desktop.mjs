import { test } from 'node:test'
import assert from 'node:assert/strict'
import { _electron as electron } from 'playwright-core'
import { execFileSync,spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { resolve } from 'node:path'

test('Windows desktop round trip', {timeout:260000},async ()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','profile-'))
  execFileSync('powershell.exe',['-NoProfile','-File','tests/voice.ps1'])
  async function launch(){
    const app=await electron.launch({args:['--user-data-dir='+profile,
      '--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+resolve('.test-run/hello.wav'),'.']})
    const page=await app.firstWindow()
    page.setDefaultTimeout(12000)
    await page.waitForSelector('textarea:not([readonly])')
    return {app,page}
  }
  let {app,page}=await launch()
  try {
    await app.evaluate(()=>{
      const processes=process.getBuiltinModule('child_process')
      const spawn=processes.spawn
      globalThis.voiceExits=[]
      processes.spawn=(file,...args)=>{
        const child=spawn(file,...args)
        if(file.endsWith('powershell.exe')) child.on('exit',code=>globalThis.voiceExits.push(code))
        return child
      }
    })
    const box=page.locator('textarea')
    await box.fill('Reply only with the word ready.')
    await box.press('Enter')
    await page.waitForSelector('.assistant',{timeout:190000})
    assert.match(await page.locator('.assistant div').innerText(),/ready/i)
    console.log('Local typed reply passed')
    for(let i=0;i<60&&!await app.evaluate(()=>globalThis.voiceExits.length);i++)
      await page.waitForTimeout(200)
    assert.deepEqual(await app.evaluate(()=>globalThis.voiceExits),[0])
    assert.equal(await page.getByRole('status').innerText(),'')
    await page.getByLabel('Mute',{exact:true}).click()
    await page.getByLabel('Unmute').waitFor()
    assert.equal(await page.evaluate(async()=> (await window.jarvis.load()).muted),true)
    await page.keyboard.down('F8')
    await page.getByText('Listening',{exact:true}).waitFor()
    await page.waitForTimeout(3800)
    const start=Date.now()
    await page.keyboard.up('F8')
    await page.waitForSelector('textarea:not([readonly])',{timeout:65000})
    assert.match(await box.inputValue(),/capital of france/i)
    console.log('Whisper milliseconds',Date.now()-start)
    await box.press('Enter')
    await page.locator('.assistant').nth(1).waitFor({timeout:190000})
    assert.match(await page.locator('.assistant div').last().innerText(),/paris/i)
    assert.deepEqual(await app.evaluate(()=>globalThis.voiceExits),[0])
    assert.equal(await page.evaluate(async()=> (await window.jarvis.load()).muted),true)
    await app.close()
    ;({app,page}=await launch())
    await page.getByLabel('Unmute').waitFor()
    assert.equal(await page.locator('article').count(),4)
    assert.match(await page.locator('.assistant div').last().innerText(),/paris/i)
    console.log('Mute and history recovered')
    // Stop only the disposable Ollama server. Keep the owner's model service running.
    const host='127.0.0.1:11548'
    await fetch('http://'+host+'/api/version').then(()=>assert.fail('Probe port busy'),()=>{})
    const server=spawn('ollama',['serve'],{env:{...process.env,OLLAMA_HOST:host,OLLAMA_NO_CLOUD:'1'},stdio:'ignore'})
    try {
      for(let i=0;i<40;i++){
        if(server.exitCode!==null)throw Error('Probe server failed')
        await page.waitForTimeout(250)
        if(await fetch('http://'+host+'/api/version').then(r=>r.ok,()=>false))break
      }
      assert.equal((await fetch('http://'+host+'/api/version')).ok,true)
    } finally {
      if(server.exitCode===null){
        const stopped=once(server,'exit')
        server.kill()
        await stopped
      }
    }
    await assert.rejects(fetch('http://'+host+'/api/version'))
    await app.evaluate((_,host)=>{
      const original=globalThis.fetch
      globalThis.fetch=(url,opts)=>original(String(url).replace('127.0.0.1:11434',host),opts)
    },host)
    await page.locator('textarea').fill('Recover this draft')
    await page.locator('textarea').press('Enter')
    await page.getByText(/No reply/).waitFor()
    assert.equal(await page.evaluate(async()=> (await window.jarvis.load()).muted),true)
    await app.close()
    ;({app,page}=await launch())
    assert.equal(await page.locator('textarea').inputValue(),'Recover this draft')
    assert.equal(await page.locator('article').count(),4)
  } finally {await app.close()}
})

test('Windows microphone opens and releases without saving audio',async()=>{
  const profile=mkdtempSync(resolve('.test-run','mic-'))
  const app=await electron.launch({args:['--user-data-dir='+profile,'.']})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    assert.equal(await page.evaluate(async()=>{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true})
      const track=stream.getAudioTracks()[0]
      const live=track.readyState==='live'
      track.stop()
      return live
    }),true)
  }finally{await app.close()}
})
