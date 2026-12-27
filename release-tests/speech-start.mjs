import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {setTimeout as delay} from 'node:timers/promises'
import childProcess from 'node:child_process'

// Exercise the actual Windows synthesizer silently. Time from answer availability
// to completed synthesis of one short phrase, excluding physical device latency.
test('Local speech startup and interruption',{timeout:30000},async t=>{
  const spawn=childProcess.spawn
  let launches=0
  t.mock.method(childProcess,'spawn',(exe,args,options)=>{
    launches++
    assert.ok(args.at(-1).includes('$v.SpeakSsml('))
    const command=args.at(-1).replace('try{$v.SpeakSsml($data.ssml)}catch{$v.Speak($data.plain)}','$v.SetOutputToNull(); $v.SpeakSsml($data.ssml)')
    assert.ok(command.includes('SetOutputToNull'))
    return spawn(exe,[...args.slice(0,-1),command],options)
  })
  buildSync({entryPoints:['desktop/voice.ts'],bundle:true,platform:'node',outfile:'dist/speech-check.cjs'})
  const voice=createRequire(import.meta.url)('../dist/speech-check.cjs')
  const times=[]
  try{
    for(let i=0;i<3;i++){
      voice.prepareSpeech?.()
      await delay(900)
      const start=performance.now()
      let failed=false
      await new Promise(resolve=>voice.speak('Paris.',()=>{failed=true},resolve))
      assert.equal(failed,false)
      times.push(Math.round(performance.now()-start))
    }
    console.log('Speech synthesis after reply ready (ms)',times)
    assert.equal(launches,3)
    let done=0
    voice.speak('This response should be interrupted.',()=>assert.fail(),()=>done++)
    voice.silence()
    await delay(250)
    assert.equal(done,1)
  }finally{voice.silence()}
})
