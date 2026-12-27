import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Synthetic speech to local model to silent Windows synthesis',{timeout:180000},async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','voice-time-'))
  execFileSync('powershell.exe',['-NoProfile','-File','tests/handsfree.ps1','-Folder',profile])
  const app=await electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,
    args:['--user-data-dir='+profile,'--use-fake-device-for-media-stream']})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(()=>{
      const cp=process.getBuiltinModule('node:child_process')
      const spawn=cp.spawn
      globalThis.synths=0
      cp.spawn=(exe,args,options)=>{
        if(!args.at(-1).includes('$v.SpeakSsml('))return spawn(exe,args,options)
        const command=args.at(-1).replace('try{$v.SpeakSsml($data.ssml)}catch{$v.Speak($data.plain)}','$v.SetOutputToNull(); $v.SpeakSsml($data.ssml)')
        const child=spawn(exe,[...args.slice(0,-1),command],options)
        child.once('exit',code=>{if(code===0)globalThis.synths++})
        return child
      }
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
    await page.getByText('Enable Hey Jarvis for this session',{exact:true}).click()
    await page.getByText(/Listening for .*Hey Jarvis/).waitFor()
    for(const [index,name] of ['wake','next'].entries()){
      await page.evaluate(async data=>{
        const source=window.audio.createBufferSource()
        source.buffer=await window.audio.decodeAudioData(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)
        source.connect(window.out)
        await new Promise(done=>{source.onended=done;source.start()})
      },readFileSync(join(profile,name+'.wav')).toString('base64'))
      const start=performance.now()
      await page.locator('.assistant').nth(index).waitFor({timeout:75000})
      await page.getByText('Listening for follow-up',{exact:true}).waitFor()
      console.log(name,'end of synthetic audio to follow-up ready (ms)',Math.round(performance.now()-start))
      assert.equal(await app.evaluate(()=>globalThis.synths),index+1)
      assert.match(await page.locator('.assistant').nth(index).innerText(),index===0?/Paris/i:/Tokyo/i)
    }
  }finally{await app.close()}
})
