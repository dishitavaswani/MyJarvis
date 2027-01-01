import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {_electron as electron} from 'playwright-core'

test('unlock prepares output once without resuming the microphone', {timeout:60000},async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','standby-'))
  const app=await electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,
    args:['--user-data-dir='+profile,'--use-fake-device-for-media-stream']})
  // Guest and microphone access require a visible Main window. Restore only
  // this disposable test window if Windows minimized it between interactions.
  const showMain=async()=>{
    const visible=await app.evaluate(({BrowserWindow})=>{
      const win=BrowserWindow.getAllWindows()[0]
      const wasVisible=win.isVisible()
      if(win.isMinimized())win.restore()
      if(!win.isVisible())win.showInactive()
      return [wasVisible,win.isVisible()]
    })
    if(!visible[0])console.log('Restored hidden test window')
    assert.ok(visible[1])
  }
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(()=>{
      globalThis.calls={loads:0,voices:0}
      const cp=process.getBuiltinModule('node:child_process')
      process.getBuiltinModule('node:os').freemem=()=>16*2**30
      const spawn=cp.spawn
      cp.spawn=(exe,args,opts)=>{
        if(args.some(a=>a.endsWith('kokoro.py'))){
          globalThis.calls.voices++
          return spawn(exe,[...args,'--silent'],opts)
        }
        return spawn(exe,args,opts)
      }
      globalThis.fetch=async(url,opts)=>{
        if(String(url).endsWith('/generate')){
          const request=JSON.parse(opts.body)
          if(request.prompt===''&&request.model==='qwen3.5:4b')globalThis.calls.loads++
          return Response.json({done:true})
        }
        return Response.json({models:String(url).endsWith('/tags')?
          [{name:'qwen3.5:4b',digest:'test',size:3*2**30}]:[]})
      }
    })
    await showMain()
    await page.evaluate(async()=>{
      window.opens=0
      const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia=async opts=>{window.opens++;return get(opts)}
      await window.jarvis.speakers('Kokoro - Fable (UK)')
      await window.jarvis.mute(false)
      await window.jarvis.microphone('strict')
    })
    const emit=(...events)=>app.evaluate(({powerMonitor},events)=>{
      for(const event of events)powerMonitor.emit(event)
    },events)
    const calls=()=>app.evaluate(()=>globalThis.calls)
    const mic=()=>page.evaluate(()=>window.jarvis.microphone())
    await page.waitForFunction(()=>window.opens===1)
    await delay(400)
    const before=await calls()
    assert.deepEqual(before,{loads:1,voices:1})
    await emit('lock-screen','suspend','resume')
    await delay(1300)
    assert.equal(await mic(),'push')
    assert.deepEqual(await calls(),before)
    await emit('unlock-screen','unlock-screen')
    await delay(1600)
    assert.deepEqual(await calls(),{loads:2,voices:2})
    assert.equal(await mic(),'push')
    assert.equal(await page.evaluate(()=>window.opens),1)
    await showMain()
    await page.evaluate(()=>window.jarvis.microphone('strict'))
    await page.waitForFunction(()=>window.opens===2)
    await delay(300)
    await emit('suspend','resume','unlock-screen')
    await page.evaluate(()=>window.jarvis.microphone('off'))
    const disabled=await calls()
    await delay(1500)
    assert.equal(await mic(),'off')
    assert.deepEqual(await calls(),disabled)
    assert.equal(await page.evaluate(()=>window.opens),2)
  }finally{await app.close()}
})
