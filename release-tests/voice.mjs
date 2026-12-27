import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Hands-free tray wake, automatic follow-up, timeout, interruption and persistent mic disable',async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','voice-'))
  execFileSync('powershell.exe',['-NoProfile','-File','tests/handsfree.ps1','-Folder',profile])
  const executablePath=process.env.MYJARVIS_TEST_EXE
  let app,page
  async function launch(){
    app=await electron.launch({executablePath,args:['--user-data-dir='+profile,'--use-fake-device-for-media-stream',...(executablePath?[]:['.'])]})
    page=await app.firstWindow()
    page.setDefaultTimeout(11000)
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(()=>{
      globalThis.turns=[]
      globalThis.transcripts=[]
      const cp=process.getBuiltinModule('node:child_process')
      const spawn=cp.spawn
      cp.spawn=(exe,args,options)=>{
        const child=spawn(exe,args,options)
        if(exe.endsWith('whisper-cli.exe'))child.stdout.on('data',chunk=>globalThis.transcripts.push(String(chunk).trim()))
        return child
      }
      const original=globalThis.fetch
      globalThis.fetch=async(url,opts)=>{
        if(!String(url).endsWith('/chat'))return original(url,opts)
        const {messages}=JSON.parse(opts.body)
        globalThis.turns.push(messages.at(-1).content)
        if([3,5].includes(globalThis.turns.length))return new Promise((_,reject)=>{
          opts.signal.addEventListener('abort',()=>reject(Error('Interrupted')))
        })
        return Response.json({message:{content:globalThis.turns.length===1?'Paris.':'Tokyo.'}})
      }
    })
    await page.evaluate(()=>{
      window.opened=0
      navigator.mediaDevices.getUserMedia=async()=>{
        window.opened++
        window.audio=new AudioContext()
        await window.audio.resume()
        window.out=window.audio.createMediaStreamDestination()
        return window.out.stream
      }
    })
  }
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const play=name=>page.evaluate(async data=>{
    const source=window.audio.createBufferSource()
    source.buffer=await window.audio.decodeAudioData(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)
    source.connect(window.out)
    await new Promise(done=>{source.onended=done;source.start()})
  },readFileSync(join(profile,name+'.wav')).toString('base64'))
  const wake=()=>page.getByText(/Listening for .*Hey Jarvis/).waitFor()
  const follow=()=>page.getByText('Listening for follow-up',{exact:true}).waitFor()
  const enable=async()=>{
    await click('Microphone settings')
    await click('Enable Hey Jarvis for this session')
    await wake()
  }
  try{
    await launch()
    assert.equal(await page.evaluate(()=>window.jarvis.microphone()),'push')
    assert.equal(await page.evaluate(()=>window.opened),0)
    await click('Mute')
    await enable()
    await play('next')
    await page.waitForTimeout(2100)
    assert.equal(await page.locator('article').count(),0)
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close())
    await play('wake')
    await follow()
    await page.locator('.floating').waitFor()
    await play('next')
    await page.getByText('Tokyo.',{exact:true}).waitFor()
    await follow()
    assert.equal(await page.locator('.assistant').count(),2)
    assert.match(await app.evaluate(()=>globalThis.turns[0]),/what is the capital of france/i)
    await page.getByText(/Listening for .*Hey Jarvis/).waitFor({timeout:15000})
    await play('wake')
    await page.getByText('Thinking',{exact:true}).waitFor()
    await play('pause')
    await follow()
    await play('next')
    await page.locator('.assistant').nth(2).waitFor()
    await follow()
    assert.equal(await page.locator('.assistant').count(),3)
    await play('wake')
    await page.getByText('Thinking',{exact:true}).waitFor()
    await play('stop')
    await wake()
    assert.equal(await page.locator('.assistant').count(),3)
    assert.equal(await page.evaluate(async()=>(await window.jarvis.load()).draft),'')
    await play('disable')
    await page.getByText('Mic off',{exact:true}).waitFor()
    await page.waitForFunction(()=>window.out.stream.getTracks()[0].readyState==='ended')
    await app.close()
    await launch()
    await page.getByText('Mic off',{exact:true}).waitFor()
    await page.keyboard.press('F8')
    assert.equal(await page.evaluate(()=>window.opened),0)
    assert.equal(await page.getByLabel('Hold to talk').isDisabled(),true)
    await enable()
    await app.evaluate(({powerMonitor})=>{powerMonitor.emit('lock-screen')})
    await page.waitForFunction(()=>window.out.stream.getTracks()[0].readyState==='ended')
    assert.equal(await page.evaluate(()=>window.jarvis.microphone()),'push')
    await enable()
    await app.close()
    await launch()
    assert.equal(await page.evaluate(()=>window.jarvis.microphone()),'push')
    assert.equal(await page.evaluate(()=>window.opened),0)
    await click('Microphone settings')
    await click('Listen when I open Jarvis')
    await wake()
    await play('wake')
    await page.locator('.assistant').nth(3).waitFor()
    await wake()
    await play('next')
    await page.waitForFunction(()=>document.querySelector('[role=status]').innerText.includes('Hey Jarvis'))
    await page.waitForTimeout(2000)
    assert.equal(await app.evaluate(()=>globalThis.turns.length),1)
    await app.close()
    await launch()
    await wake()
    assert.equal(await page.evaluate(()=>window.jarvis.microphone()),'strict')
    await click('Microphone settings')
    await click('Use push-to-talk only')
    await app.close()
    await launch()
    assert.equal(await page.evaluate(()=>window.jarvis.microphone()),'push')
  }catch(error){
    if(page&&!page.isClosed())console.log(await page.getByRole('status').innerText(),await app.evaluate(()=>[globalThis.turns,globalThis.transcripts]))
    throw error
  }finally{await app?.close()}
})
