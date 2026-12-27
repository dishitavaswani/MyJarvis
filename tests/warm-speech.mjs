import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {PassThrough} from 'node:stream'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import cp from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'

buildSync({entryPoints:['desktop/voice.ts'],bundle:true,platform:'node',outfile:'dist/warm-speech.cjs'})
const voice=createRequire(import.meta.url)('../dist/warm-speech.cjs')
const george={voice:'Kokoro - George (UK)',style:'Cinematic',mood:'conversation'}

function setup(t){
  const workers=[]
  t.mock.method(fs,'existsSync',()=>true)
  t.mock.method(os,'freemem',()=>8*2**30)
  t.mock.method(cp,'spawn',exe=>{
    const worker=Object.assign(new EventEmitter(),{
      exe,stdin:new PassThrough(),stdout:new PassThrough(),exitCode:null,killed:false,
      kill(){this.killed=true}
    })
    workers.push(worker)
    return worker
  })
  t.after(()=>voice.silence())
  return workers
}

test('One engine handles consecutive turns and releases when memory is low',t=>{
  const workers=setup(t)
  let done=0
  for(let i=0;i<2;i++){
    voice.beginTurn()
    voice.prepareSpeech(george.voice)
    voice.speak('Ready.',assert.fail,()=>done++,george)
    assert.equal(workers.length,1)
    const line=workers[0].stdin.read().toString()
    assert.ok(line.endsWith('\n'))
    assert.equal(JSON.parse(line).sid,26)
    workers[0].stdout.write('do')
    assert.equal(done,i)
    workers[0].stdout.write('ne 32000\r\n')
    assert.equal(done,i+1)
    assert.equal(workers[0].killed,false)
  }
  os.freemem.mock.mockImplementation(()=>2*2**30)
  voice.beginTurn()
  assert.equal(workers[0].killed,true)
  voice.speak('Ready.',assert.fail,undefined,george)
  assert.match(workers[1].exe,/powershell.exe$/)
})

test('Late completion cannot end a newer turn and a failed worker falls back only once',t=>{
  const workers=setup(t)
  let done=0
  const start=()=>voice.speak('Hello.',assert.fail,()=>done++,george)
  start()
  voice.silence()
  assert.equal(done,1)
  start()
  workers[0].stdout.write('done 1234\n')
  workers[0].emit('exit',1)
  assert.equal(done,1)
  assert.equal(workers.length,2)
  workers[1].emit('exit',0)
  assert.equal(workers.length,3)
  assert.match(workers[2].exe,/powershell.exe$/)
  workers[2].emit('exit',0)
  assert.equal(done,2)
})
