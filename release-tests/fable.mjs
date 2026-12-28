import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {_electron as electron} from 'playwright-core'

test('Fable keeps short answers, synchronizes voice turns and stops queued speech',{timeout:90000},async()=>{
  const profile=mkdtempSync(resolve('.test-run','fable-'))
  const app=await electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,
    args:['--user-data-dir='+profile,'--use-fake-device-for-media-stream']})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate((_,audible)=>{
      const cp=process.getBuiltinModule('node:child_process')
      const spawn=cp.spawn
      globalThis.events=[]
      globalThis.skipped=false
      cp.spawn=(exe,args,opts)=>{
        if(!args.some(a=>a.endsWith('kokoro.py')))return spawn(exe,args,opts)
        const child=spawn(exe,audible?args:[...args,'--silent'],{...opts,stdio:['pipe','pipe','pipe']})
        child.stderr.on('data',data=>{if(/OOV|skipped/i.test(data.toString()))globalThis.skipped=true})
        process.getBuiltinModule('node:readline').createInterface({input:child.stdout}).on('line',line=>{
          globalThis.events.push([line.split(' ')[0],Date.now()])
        })
        return child
      }
      const original=globalThis.fetch
      globalThis.fetch=(url,options)=>String(url).endsWith('/chat')?
        Promise.resolve(new Response(JSON.stringify({message:{content:globalThis.reply},done:true}))):original(url,options)
    },process.env.JARVIS_AUDIBLE_TEST==='1')
    const calls=()=>app.evaluate(()=>globalThis.events)
    const wait=async n=>{
      for(let i=0;i<400;i++){
        if((await calls()).length>=n)return
        await delay(75)
      }
      assert.fail('Missing playback event')
    }
    await page.evaluate(async()=>{
      await window.jarvis.speakers('Kokoro - Fable (UK)')
      await window.jarvis.mute(false)
      await window.jarvis.microphone('strict')
    })
    const ask=async(reply,spoken)=>{
      await app.evaluate((_,text)=>{globalThis.reply=text},reply)
      return page.evaluate(async spoken=>{
        const start=Date.now()
        await window.jarvis.ask('How is my project doing?',spoken)
        return [start,Date.now()]
      },spoken)
    }
    const first=await ask('Good morning, your project is ready, and all the tests have passed.',false)
    await wait(2)
    const longer='The checks have passed. Your project is ready to try. Would you like to open it now?'
    const second=await ask(longer,true)
    await wait(8)
    const timing=await page.evaluate(()=>window.jarvis.timing())
    assert.equal(timing.split('\n').length,2)
    assert.match(timing.split('\n')[0],/^Requested context (2048|4096) \/ first text \d+ ms \/ speech start signal \d+ ms$/)
    const events=await calls()
    assert.deepEqual(events.map(e=>e[0]),Array(4).fill(['playing','done']).flat())
    console.log('Cold and warm audio onset, warm text offset in ms',events[0][1]-first[0],events[2][1]-second[0],second[1]-events[2][1])
    assert.ok(Math.abs(second[1]-events[2][1])<500)
    assert.equal(await app.evaluate(()=>globalThis.skipped),false)
    if(process.env.JARVIS_AUDIBLE_TEST!=='1'){
      await ask(longer,false)
      await page.evaluate(()=>window.jarvis.stop())
      await delay(1800)
      assert.equal((await calls()).length,8)
    }
  }finally{await app.close()}
})
