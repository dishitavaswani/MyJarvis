import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'

buildSync({entryPoints:['core/voice.ts'],bundle:true,platform:'node',outfile:'dist/intents.cjs'})
const {voiceIntent,Utterance}=createRequire(import.meta.url)('../dist/intents.cjs')

test('Wake phrase is anchored and hands-free cannot invoke slash commands',()=>{
  for(const text of ['Jarvis','They said hey Jarvis','Hey Jarvison','Hello Jarvis','What time is it?'])
    assert.equal(voiceIntent(text,false,false),undefined)
  assert.deepEqual(voiceIntent('Hey, Jarvis!',false,false),{action:'ready'})
  assert.deepEqual(voiceIntent('Hey Jarvis. Hello!',false,false),{action:'ask',question:'Hello!'})
  assert.deepEqual(voiceIntent('What about Japan?',true,false),{action:'ask',question:'What about Japan?'})
  for(const text of ['[music]','/run example','Hey Jarvis, /skill read','(silence)'])
    assert.equal(voiceIntent(text,true,false),undefined)
})

test('An occupied conversation accepts only explicit wake interruptions',()=>{
  for(const text of ['stop','new task','Hey Jarvis, new task'])assert.equal(voiceIntent(text,true,true),undefined)
  assert.equal(voiceIntent('Hey Jarvis, stop.',false,true).action,'stop')
  assert.equal(voiceIntent('wait',true,true),undefined)
  assert.equal(voiceIntent('Hey Jarvis, wait.',false,true).action,'pause')
  assert.equal(voiceIntent('Hey Jarvis, hold on!',false,true).action,'pause')
  assert.equal(voiceIntent('Hey Jarvis, stop listening.',false,true).action,'disable')
})

test('Short noise and silence are discarded, speech is bounded and resettable',()=>{
  const gate=new Utterance()
  const quiet=new Int16Array(1024)
  const voice=new Int16Array(1024).fill(1500)
  for(let i=0;i<100;i++)assert.equal(gate.feed(quiet),undefined)
  gate.feed(voice)
  for(let i=0;i<10;i++)assert.equal(gate.feed(quiet),undefined)
  gate.reset()
  for(let i=0;i<5;i++)gate.feed(voice)
  for(let i=0;i<9;i++)assert.equal(gate.feed(quiet),undefined)
  assert.equal(gate.feed(quiet).length,15*1024)
  for(let i=0;i<319;i++)assert.equal(gate.feed(voice),undefined)
  assert.equal(gate.feed(voice).length,320*1024)
  for(let i=0;i<5;i++)gate.feed(voice)
  gate.reset()
  for(let i=0;i<10;i++)assert.equal(gate.feed(quiet),undefined)
})

test('A wake phrase tolerates a pause while longer follow-ups finish sooner',()=>{
  const gate=new Utterance()
  const quiet=new Int16Array(1024),speech=new Int16Array(1024).fill(1000)
  for(const follow of [true,false]){
    for(let i=0;i<12;i++)gate.feed(speech,follow)
    for(let i=0;i<9;i++)assert.equal(gate.feed(quiet,follow),undefined)
    assert.equal(gate.inSpeech,true)
    for(let i=0;i<12;i++)gate.feed(speech,follow)
    const wait=follow?7:10
    for(let i=1;i<wait;i++)assert.equal(gate.feed(quiet,follow),undefined)
    assert.equal(gate.feed(quiet,follow).length,(33+wait)*1024)
    assert.equal(gate.inSpeech,false)
  }
})
