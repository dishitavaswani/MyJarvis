import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Phase 23 synthetic speech to local Fable playback marker',{timeout:260000},async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','voice-bench-'))
  execFileSync('powershell.exe',['-NoProfile','-File','tests/handsfree.ps1','-Folder',profile])
  const app=await electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,
    args:['--user-data-dir='+profile,'--use-fake-device-for-media-stream']})
  try{
    const page=await app.firstWindow()
    // Load existing weights without priming the answer or touching the user's history.
    const idle=process.env.JARVIS_IDLE_BENCH
    const resident=async()=>{
      const response=await fetch('http://127.0.0.1:11434/api/ps',{redirect:'error'})
      assert.ok(response.ok)
      return (await response.json()).models.find(m=>m.name==='qwen3.5:4b')
    }
    const pauses=process.env.JARVIS_PAUSE_BENCH==='1'
    const cold=process.env.JARVIS_COLD_BENCH==='1'
    if(cold){
      const inventory=await fetch('http://127.0.0.1:11434/api/ps',{redirect:'error'})
      assert.deepEqual((await inventory.json()).models,[],'Wait for Ollama to idle before comparing cold starts')
    }else{
      const warm=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',redirect:'error',
        body:JSON.stringify({model:'qwen3.5:4b',prompt:'',stream:false,options:{num_ctx:4096}})})
      assert.ok(warm.ok)
      await warm.json()
    }
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate((_,idle)=>{
      const cp=process.getBuiltinModule('node:child_process')
      const spawn=cp.spawn
      globalThis.turn={}
      const orig=globalThis.fetch
      globalThis.fetch=(url,options)=>{
        if(String(url).endsWith('/chat')){
          globalThis.turn.requests=(globalThis.turn.requests??0)+1
          globalThis.turn.request=Date.now()
          const body=JSON.parse(options.body)
          body.options.temperature=0
          body.options.seed=23
          // Accelerate only the chat expiry. Leave the app's refresh policy intact.
          if(idle)body.keep_alive='25s'
          if(globalThis.turn.index===5)body.keep_alive='2s'
          globalThis.turn.model=body.model
          globalThis.turn.context=body.options.num_ctx
          options={...options,body:JSON.stringify(body)}
        }
        return orig(url,options)
      }
      cp.spawn=(exe,args,options)=>{
        const kokoro=args.some(a=>a.endsWith('kokoro.py'))
        if(args.at(-1).includes('$v.SpeakSsml('))throw Error('Unexpected Windows fallback')
        const child=spawn(exe,kokoro?[...args,'--silent']:args,options)
        if(exe.endsWith('whisper-cli.exe')){
          globalThis.turn.decodes=(globalThis.turn.decodes??0)+1
          globalThis.turn.whisper=Date.now()
          child.once('close',()=>{globalThis.turn.decoded=Date.now()})
        }
        if(kokoro){
          process.getBuiltinModule('node:readline').createInterface({input:child.stdout}).on('line',line=>{
            if(line==='playing')globalThis.turn.play??=Date.now()
          })
        }
        return child
      }
    },idle)
    await page.evaluate(async()=>{
      await window.jarvis.speakers('Kokoro - Fable (UK)')
      await window.jarvis.mute(false)
    })
    await page.evaluate(()=>{
      navigator.mediaDevices.getUserMedia=async()=>{
        window.audio=new AudioContext()
        await window.audio.resume()
        window.out=window.audio.createMediaStreamDestination()
        return window.out.stream
      }
    })
    await page.getByLabel('Microphone settings').click()
    await page.getByText('Listen when I open Jarvis',{exact:true}).click()
    await page.getByText(/Listening for .*Hey Jarvis/).waitFor()
    const clips=idle?['wake','japan','wake']:['wake','japan','wake','japan','wake','japan']
    for(const [index,name] of clips.entries()){
      if(idle&&index){
        await page.waitForTimeout(35000)
        const loaded=!!await resident()
        console.log('4B after idle',loaded)
        assert.equal(loaded,idle==='refresh')
      }
      await page.waitForTimeout(cold&&index===3?40000:550)
      await app.evaluate((_,index)=>{globalThis.turn={index}},index)
      const gap=pauses?[320,320,400,400,480,480][index]:0
      const start=await page.evaluate(async ({data,gap})=>{
        const source=window.audio.createBufferSource()
        const clip=await window.audio.decodeAudioData(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)
        let buffer=clip
        if(gap){
          // The local Windows fixtures have a word boundary near 1.69 seconds.
          const split=Math.round(clip.sampleRate*1.69)
          const pad=Math.round(clip.sampleRate*gap/1000)
          const input=clip.getChannelData(0)
          buffer=window.audio.createBuffer(1,input.length+pad,clip.sampleRate)
          buffer.copyToChannel(input.subarray(0,split),0)
          buffer.copyToChannel(input.subarray(split),0,split+pad)
        }
        source.buffer=buffer
        source.connect(window.out)
        const samples=source.buffer.getChannelData(0)
        let last=samples.length-1
        while(last>0&&Math.abs(samples[last])<0.012)last--
        const end=Date.now()+Math.round(1000*last/source.buffer.sampleRate)
        return new Promise(done=>{source.onended=()=>done(end);source.start()})
      },{gap,data:readFileSync(join(profile,name+'.wav')).toString('base64')})

      await page.locator('.assistant').nth(index).waitFor({timeout:75000})
      await page.getByText(/Listening for .*Hey Jarvis/,{exact:true}).waitFor()
      let t=await app.evaluate(()=>globalThis.turn)
      for(let i=0;i<200&&!t.play;i++){
        await page.waitForTimeout(100)
        t=await app.evaluate(()=>globalThis.turn)
      }
      assert.ok(t.play&&t.decoded&&t.request&&t.whisper,JSON.stringify(t))
      if(pauses){
        assert.ok(t.request>=start,'generation began before speech ended')
        assert.equal(t.requests,1)
      }
      const answer=await page.locator('.assistant').nth(index).innerText()
      assert.match(answer,index%2===0?/Paris/i:/Tokyo/i)
      console.log(JSON.stringify({index,name,gap,decodes:t.decodes,model:t.model,context:t.context,endpoint:t.whisper-start,whisper:t.decoded-t.whisper,
        toRequest:t.request-start,generationAndSpeech:t.play-t.request,total:t.play-start}))
    }
    if(idle==='refresh'){
      // Simulate pressure only in the disposable app. Never allocate host RAM.
      await page.waitForTimeout(17000)
      const before=await resident()
      assert.ok(Date.parse(before?.expires_at)>Date.now()+120000,'4B must have been renewed before simulating pressure')
      console.log('4B resident bytes',before.size)
      await app.evaluate(()=>{
        const os=process.getBuiltinModule('node:os')
        globalThis.restoreMemory=os.freemem
        os.freemem=()=>3*2**30
      })
      await page.waitForTimeout(18000)
      assert.equal(await resident(),undefined)
      console.log('4B released under simulated memory pressure')
      const free=await app.evaluate(()=>{
        const os=process.getBuiltinModule('node:os')
        os.freemem=globalThis.restoreMemory
        return os.freemem()
      })
      if(free>=11*2**30){
        await page.waitForTimeout(22000)
        assert.ok(await resident(),'4B should return after RAM recovers')
        console.log('4B reloaded after restoring real free RAM')
      }
    }
  }finally{await app.close()}
})
