import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {EventEmitter} from 'node:events'
import {PassThrough} from 'node:stream'
import {buildSync} from 'esbuild'

const require=createRequire(import.meta.url)
buildSync({entryPoints:['desktop/voice.ts'],bundle:true,platform:'node',outfile:'dist/idle-check.cjs'})
const {handsFreeSpeech,warmSpeech}=require('../dist/idle-check.cjs')

test('hands-free neural worker releases at five minutes, on memory pressure or on disable',t=>{
  const voice='Kokoro - Fable (UK)'
  let now=0,free=8,kills=0
  t.mock.timers.enable({apis:['setTimeout']})
  t.mock.method(performance,'now',()=>now)
  t.mock.method(require('node:os'),'freemem',()=>free*2**30)
  t.mock.method(require('node:fs'),'existsSync',()=>true)
  t.mock.method(require('node:child_process'),'spawn',()=>Object.assign(new EventEmitter(),{
    stdin:new PassThrough(),stdout:new PassThrough(),exitCode:null,kill(){kills++}
  }))
  function advance(ms){
    now+=ms
    t.mock.timers.tick(ms)
  }
  handsFreeSpeech(true)
  warmSpeech(voice)
  advance(299999)
  assert.equal(kills,0)
  advance(1)
  assert.equal(kills,1)
  warmSpeech(voice)
  free=3.5
  advance(10000)
  assert.equal(kills,2)
  free=8
  warmSpeech(voice)
  handsFreeSpeech(false)
  assert.equal(kills,3)
  warmSpeech(voice)
  advance(30000)
  assert.equal(kills,4)
})
