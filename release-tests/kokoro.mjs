import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {_electron as electron} from 'playwright-core'

mkdirSync('.test-run',{recursive:true})
const root=mkdtempSync(resolve('.test-run','neural-'))
test('George and Fable synthesize different 24 kHz speech offline',{timeout:90000},async()=>{
  console.log(root)
  const waves=[]
  for(const [sid,name] of [[26,'George'],[25,'Fable']]){
    const start=performance.now()
    const child=spawn('python.exe',['-I','-B','workers/kokoro.py','--sample'],{windowsHide:true,timeout:35000})
    const chunks=[]
    let ready=false,loaded=0
    child.stdout.on('data',chunk=>chunks.push(chunk))
    child.stderr.on('data',chunk=>{
      if(ready||!chunk.toString().includes('ready'))return
      ready=true
      loaded=performance.now()
      child.stdin.end(JSON.stringify({sid,speed:0.98,plain:'The build is ready, would you like to try it now?'}))
    })
    const [code]=await once(child,'close')
    assert.equal(code,0)
    const wav=Buffer.concat(chunks)
    assert.equal(wav.toString('ascii',0,4),'RIFF')
    assert.equal(wav.readUInt32LE(24),24000)
    assert.ok(wav.length>48000&&wav.subarray(44).some(b=>b))
    waves.push(wav)
    console.log(name,'load ms',Math.round(loaded-start),'render and exit ms',Math.round(performance.now()-loaded),'audio seconds',(wav.length-44)/48000)
    writeFileSync(join(root,name+'.wav'),wav)
  }
  assert.notDeepEqual(waves[0],waves[1])
})

test('Packaged Kokoro reuse, idle release, cancellation and Windows recovery',{timeout:150000},async()=>{
  const app=await electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,args:['--user-data-dir='+join(root,'profile')]})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(()=>{
      const cp=process.getBuiltinModule('node:child_process')
      const start=cp.spawn
      globalThis.runs=[]
      const original=globalThis.fetch
      globalThis.fetch=(url,options)=>String(url).endsWith('/chat')?
        Promise.resolve(Response.json({message:{content:'The build is ready, would you like to try it now?'}})):original(url,options)
      cp.spawn=(exe,args,options)=>{
        const neural=args.some(a=>a.endsWith('kokoro.py'))
        const windows=args.at(-1).includes('$v.SpeakSsml(')
        if(!neural&&!windows)return start(exe,args,options)
        const record={neural,completed:[],done:false}
        globalThis.runs.push(record)
        if(neural){
          args=globalThis.fail?['-I','-c','raise SystemExit(2)']:[...args,'--silent']
          options={...options,stdio:['pipe','pipe','ignore']}
        }else{
          args=[...args.slice(0,-1),args.at(-1).replace('$data=ConvertFrom-Json','$v.SetOutputToNull(); $data=ConvertFrom-Json')]
        }
        const child=start(exe,args,options)
        if(neural){
          const startTime=Date.now()
          process.getBuiltinModule('node:readline').createInterface({input:child.stdout}).on('line',line=>{
            if(line.startsWith('done '))record.completed.push({bytes:Number(line.slice(5)),elapsed:Date.now()-startTime})
          })
        }
        child.on('close',code=>Object.assign(record,{code,done:true}))
        return child
      }
    })
    const calls=()=>app.evaluate(()=>globalThis.runs)
    const wait=async n=>{
      for(let i=0;i<200;i++){
        const records=await calls()
        if(records[n]?.done)return records[n]
        await delay(100)
      }
      assert.fail('Speech did not finish')
    }
    const name='Kokoro - George (UK)'
    const prefs=await page.evaluate(name=>window.jarvis.speakers(name),name)
    assert.equal(prefs.selected,name)
    assert.ok(prefs.names.includes('Kokoro - Fable (UK)'))
    const preview=()=>page.evaluate(()=>window.jarvis.previewVoice())
    const times=[]
    for(let i=0;i<4;i++){
      const start=performance.now()
      await page.evaluate(()=>window.jarvis.ask('Is the build ready?'))
      for(let n=0;n<400;n++){
        if((await calls())[0]?.completed.length===i+1)break
        await delay(50)
      }
      const records=await calls()
      assert.equal(records.length,1)
      assert.equal(records[0].completed.length,i+1)
      assert.ok(records[0].completed[i].bytes>48000)
      assert.equal(records[0].done,false)
      times.push(Math.round(performance.now()-start))
    }
    console.log('Kokoro first and subsequent silent turns (ms)',times)
    const idleStart=performance.now()
    await delay(28000)
    assert.equal((await calls())[0].done,false)
    await wait(0)
    console.log('Worker released after idle (ms)',Math.round(performance.now()-idleStart))
    await preview()
    await page.evaluate(()=>window.jarvis.stop())
    await wait(1)
    await delay(150)
    assert.equal((await calls()).length,2)
    await preview()
    await page.evaluate(()=>window.jarvis.mute(true))
    await wait(2)
    await page.evaluate(()=>window.jarvis.mute(false))
    assert.equal((await calls()).length,3)
    await app.evaluate(()=>{globalThis.fail=true})
    await preview()
    const recovery=await wait(4)
    assert.equal(recovery.neural,false)
    assert.equal(recovery.code,0)
    assert.equal((await calls()).length,5)
  }finally{await app.close()}
})
