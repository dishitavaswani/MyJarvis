import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'

buildSync({entryPoints:['core/voice.ts'],bundle:true,platform:'node',outfile:'dist/intents.cjs'})
const {voiceIntent,Utterance,EarlyRecognition}=createRequire(import.meta.url)('../dist/intents.cjs')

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

test('a nine-frame hesitation cancels partial speech and keeps the whole question',async()=>{
  const session=new AbortController()
  const calls=[]
  const early=new EarlyRecognition(async(pcm,signal)=>{
    calls.push({samples:pcm.length,signal})
    return calls.length===1?'Hey Jarvis, stop':'Hey Jarvis, stop at the next station'
  })
  const gate=new Utterance(pcm=>pcm?early.start(pcm,session.signal):early.clear())
  const sound=new Int16Array(1024).fill(1200),quiet=new Int16Array(1024)
  for(const [frame,count] of [[sound,16],[quiet,9],[sound,8],[quiet,9]]){
    for(let i=0;i<count;i++)assert.equal(gate.feed(frame),undefined)
  }
  assert.equal(calls.length,2)
  assert.equal(calls[0].signal.aborted,true)
  const audio=gate.feed(quiet)
  assert.equal(audio.length,43*1024)
  const text=await early.finish(audio,session.signal)
  assert.equal(voiceIntent(text,false,false).question,'stop at the next station')
  assert.equal(calls.length,2)
  assert.equal(calls[1].samples,37*1024)
})

test('recognition rejects stale prefixes, resumed speech, failed previews and closed sessions',async()=>{
  for(const reason of ['prefix','tail','empty','error','abort','reset']){
    const session=new AbortController()
    let calls=0
    const early=new EarlyRecognition(async()=>{
      if(++calls===2)return 'full'
      if(reason==='error')throw Error('decode')
      return reason==='empty'?'':'partial'
    })
    const short=new Int16Array(20*1024)
    const full=new Int16Array(26*1024)
    early.start(short,session.signal)
    if(reason==='prefix')full[1]=1
    if(reason==='tail')full.fill(500,short.length)
    if(reason==='reset')early.clear()
    if(reason==='abort'){
      const output=early.finish(full,session.signal)
      session.abort()
      await assert.rejects(output,{name:'AbortError'})
    }else assert.equal(await early.finish(full,session.signal),'full')
  }
})

test('short wake phrases never start a speculative decode and draft resets cancel it',()=>{
  const previews=[]
  const gate=new Utterance(pcm=>previews.push(!!pcm))
  const speech=new Int16Array(1024).fill(600),quiet=new Int16Array(1024)
  for(let i=0;i<12;i++)gate.feed(speech)
  for(let i=0;i<9;i++)gate.feed(quiet)
  assert.deepEqual(previews,[])
  for(let i=0;i<6;i++)gate.feed(speech)
  for(let i=0;i<4;i++)gate.feed(quiet)
  gate.reset()
  assert.deepEqual(previews,[true,false])
})
