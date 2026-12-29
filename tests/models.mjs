import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {join,resolve} from 'node:path'
const require=createRequire(import.meta.url)
buildSync({entryPoints:['core/models.ts'],bundle:true,platform:'node',outfile:'dist/models.cjs'})
const {Router,eligible,score,contextFor}=require('../dist/models.cjs')
const unit=2**30
const small={name:'qwen3.5:4b',digest:'a',size:1e8}
const coder={name:'qwen2.5-coder:7b',digest:'b',size:2e8}
const stats={passed:null,latency:0,successes:0,failures:0}

test('Routing respects local capabilities, task type, context and RAM headroom',()=>{
  for(const extra of [{size:18*unit},{remote_host:'remote'},{name:'abc:cloud'},{capabilities:['embedding']},{context_length:3000}]){
    assert.equal(eligible({...small,...extra},'code',16*unit,0),false)
  }
  assert.equal(eligible(small,'chat',4*unit,0),true)
  assert.ok(score(coder,'code',stats)>score(small,'code',stats))
  assert.ok(score(coder,'chat',stats)<score(small,'chat',stats))
})

test('Local attempts serialize, retry once and respect cancellation',async t=>{
  const router=new Router()
  router.init(':memory:')
  t.mock.method(globalThis,'fetch',async url=>Response.json({models:url.endsWith('tags')?[small,coder]:[]}))
  const log=[]
  await Promise.all([router.run('code',async model=>{
    log.push(model)
    if(model===coder.name)throw Error('load failed')
  }),router.run('chat',async()=>log.push('next'))])
  assert.deepEqual(log,[coder.name,small.name,'next'])
  const abort=new AbortController()
  let attempts=0
  await assert.rejects(router.run('plan',async()=>{attempts++;abort.abort();throw Error('cancelled')},abort.signal))
  assert.equal(attempts,1)
})

test('New model probes use synthetic inputs and persist by digest across restarts',async t=>{
  mkdirSync('.test-run',{recursive:true})
  const path=join(mkdtempSync(resolve('.test-run','models-')),'models.sqlite')
  const model={...small,name:'local:tiny'}
  let probes=0
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url.endsWith('chat')){
      probes++
      assert.match(options.body,/minutes/)
      return Response.json({message:{content:'120'}})
    }
    return Response.json({models:url.endsWith('tags')?[model]:[]})
  })
  for(const digest of ['a','a','new']){
    model.digest=digest
    const router=new Router()
    router.init(path)
    assert.equal(await router.run('chat',async name=>name),model.name)
  }
  assert.equal(probes,2)
})

test('Chat comparison warms up, times three checks and skips unrelated models',async t=>{
  const router=new Router()
  router.init(':memory:')
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url.endsWith('chat')){
      calls.push(JSON.parse(options.body).model)
      return Response.json({message:{content:calls.length===3?'wrong':'120'}})
    }
    return Response.json({models:url.endsWith('tags')?[small,coder,{...small,name:'qwen3.5:2b',digest:'two'}]:[]})
  })
  const results=await router.compareChat()
  assert.deepEqual(calls,[...Array(4).fill('qwen3.5:2b'),...Array(4).fill('qwen3.5:4b')])
  assert.match(results[0],/2b · 2\/3 correct · median \d+ ms/)
  assert.match(results[1],/4b · 3\/3 correct/)
})

const {chatJob,calculate}=require('../dist/models.cjs')
const tiny={name:'qwen3.5:2b',digest:'tiny',size:1e8}
const deep={name:'qwen3:30b-a3b',digest:'deep',size:1e8}

test('Classify standalone greetings separately from contextual requests',()=>{
  for(const [input,job] of [
    ['Hello, Jarvis!','quick'],['Thanks','quick'],['Hey Jarvis, draft an email','chat'],
    ['What about the second one?','chat'],['Brainstorm my app','plan'],
    ['Review my code','code'],['Debug this traceback','code'],
    ['Design the architecture for this Python project','deep']
  ])assert.equal(chatJob(input),job)
})

test('Arithmetic and clock offsets use bounded expressions and unambiguous prior times',()=>{
  assert.equal(calculate('What is 14:40 plus 45 minutes?'),'15:25')
  assert.equal(calculate('Actually push it back 45 minutes. Reply with just the new time in HH:MM.','Our design review is at 14:40.'),'15:25')
  assert.equal(calculate('Move it earlier by 1 hour','Meet at 00:30'),'23:30 (-1d). No event was changed.')
  assert.equal(calculate('23:49 + 15 mins'),'00:04 (+1d)')
  assert.equal(calculate('Push it back 45 minutes','11:00 or 13:00?'),undefined)
  assert.equal(calculate('Push it back 45 minutes','11:00 PM'),undefined)
  assert.equal(calculate('Calculate 9 × -4'),'-36')
  assert.equal(calculate('3/0'),'Division by zero is undefined.')
  assert.equal(calculate('4+5 and send an email'),undefined)
})

test('Prefer measured roles and constrain fallbacks to available memory',async t=>{
  const router=new Router()
  router.init(':memory:')
  let models=[deep,coder,tiny,small]
  t.mock.method(globalThis,'fetch',async url=>Response.json({models:url.endsWith('tags')?models:[]}))
  for(const [job,model] of [['quick',tiny],['chat',small],['plan',small],['deep',deep],['code',coder]]){
    assert.equal(await router.run(job,async name=>name),model.name)
  }
  models=[{...deep,size:1000*unit},small,tiny]
  assert.equal(await router.run('deep',async name=>name),small.name)
  models=[tiny,deep]
  await assert.rejects(router.run('code',async()=>assert.fail('ineligible')))
  models=[small,tiny]
  assert.equal(await router.run('quick',async name=>{
    if(name===tiny.name)throw Error('Unavailable')
    return name
  }),small.name)
  assert.match(router.summary,/4b · quick · \d+ ms · retry/)
})

test('Never forward a user prompt to an unknown model after a failed synthetic probe',async t=>{
  const router=new Router()
  router.init(':memory:')
  const models=[{...small,name:'newmodel:1b',digest:'new'}]
  let calls=0
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.endsWith('chat')){calls++;return Response.json({message:{content:'incorrect'}})}
    return Response.json({models:url.endsWith('tags')?models:[]})
  })
  for(let i=0;i<2;i++)await assert.rejects(router.run('chat',async()=>assert.fail('private data')))
  assert.equal(calls,1)
})

test('Cancelling queued speech returns before coding finishes and never dispatches it',async t=>{
  const router=new Router()
  router.init(':memory:')
  t.mock.method(globalThis,'fetch',async url=>Response.json({models:url.endsWith('tags')?[small,coder]:[]}))
  let release,started
  const ready=new Promise(resolve=>{started=resolve})
  const running=router.run('code',()=>new Promise(resolve=>{release=resolve;started()}))
  await ready
  const controller=new AbortController()
  const calls=[]
  const waiting=router.run('chat',async()=>calls.push('cancelled'),controller.signal)
  const later=router.run('chat',async()=>calls.push('later'))
  controller.abort()
  try{
    const result=await Promise.race([waiting.catch(e=>e.name),new Promise(resolve=>setImmediate(()=>resolve('late')))])
    assert.equal(result,'AbortError')
    assert.deepEqual(calls,[])
  }finally{release();await Promise.all([running,later])}
  assert.deepEqual(calls,['later'])
})

test('context budgets protect long inputs and reserve memory for speech',()=>{
  const gb=2**30
  assert.equal(contextFor('quick',512,8*gb),1024)
  assert.equal(contextFor('quick',513,8*gb),4096)
  assert.equal(contextFor('chat',1200,5*gb),2048)
  assert.equal(contextFor('chat',1201,5*gb),4096)
  assert.equal(contextFor('chat',600,6*gb),4096)
  assert.equal(contextFor('code',3501,8*gb),8192)
  assert.equal(contextFor('code',3501,7*gb),4096)
  assert.equal(contextFor('plan',4000,8*gb),4096)
})

test('hands-free preload uses an empty local prompt and leaves resident models alone',async t=>{
  const router=new Router()
  router.init(':memory:')
  const controller=new AbortController()
  let installed=[small],loaded=[coder]
  const loads=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url.endsWith('/generate')){
      loads.push(JSON.parse(options.body))
      assert.equal(options.redirect,'error')
      return Response.json({done:true})
    }
    return Response.json({models:url.endsWith('/tags')?installed:loaded})
  })
  await router.warmChat(controller.signal,()=>16*unit)
  loaded=[]
  installed=[{...small,remote_host:'remote'}]
  await router.warmChat(controller.signal,()=>16*unit)
  installed=[{...small,size:100000*unit}]
  await router.warmChat(controller.signal,()=>16*unit)
  assert.equal(loads.length,0)
  installed=[small]
  await router.warmChat(controller.signal,()=>16*unit)
  await router.warmChat(controller.signal,()=>7*unit)
  controller.abort()
  await router.warmChat(controller.signal,()=>16*unit)
  assert.deepEqual(loads,[{model:small.name,prompt:'',stream:false,keep_alive:'10m',options:{num_ctx:4096}}])
})

test('short spoken facts use a resident 2B without requiring a model switch',async t=>{
  const {chatJob}=require('../dist/models.cjs')
  for(const text of ['What is the capital of Japan?', 'Who wrote Hamlet?', 'What is the chemical symbol for gold?']){
    assert.equal(chatJob(text), 'chat')
    assert.equal(chatJob(text,true), 'fact')
  }
  for(const text of ['What is the capital of that country?', 'Who wrote it?', 'What is the capital?', 'Who wrote my code?', 'Compare currencies']){
    assert.notEqual(chatJob(text,true),'fact')
  }
  const router=new Router()
  router.init(':memory:')
  const fast={...small,digest:'fast',name:'qwen3.5:2b'}
  let loaded=[small]
  t.mock.method(globalThis,'fetch',async url=>Response.json({models:url.endsWith('tags')?[small,fast]:loaded}))
  assert.equal(await router.run('fact',async name=>name),small.name)
  loaded=[fast]
  assert.equal(await router.run('fact',async name=>name),fast.name)
  assert.equal(await router.run('chat',async name=>name),small.name)
})

test('4B renews near expiry, releases on pressure and waits for RAM to recover',async t=>{
  const router=new Router()
  router.init(':memory:')
  const controller=new AbortController()
  let free=12,loaded=[]
  const requests=[]
  const check=()=>router.warmChat(controller.signal,()=>free*unit)
  const resident=seconds=>({...small,context_length:4096,expires_at:new Date(Date.now()+seconds*1000).toISOString()})
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url.endsWith('/generate')){
      const body=JSON.parse(options.body)
      assert.equal(body.prompt,'')
      assert.equal(body.model,small.name)
      requests.push(body.keep_alive)
      loaded=body.keep_alive===0?[]:[resident(600)]
      return Response.json({done:true})
    }
    return Response.json({models:url.endsWith('tags')?[small]:loaded})
  })
  loaded=[resident(120)]
  await check()
  loaded=[{...resident(30),context_length:8192}]
  await check()
  loaded=[resident(30)]
  await check()
  await check()
  assert.deepEqual(requests,['10m'])
  free=4
  await check()
  await check()
  free=7
  await check()
  assert.deepEqual(requests,['10m',0])
  free=12
  await check()
  loaded=[resident(300)] // another request changed the expiry
  free=4
  await check()
  assert.deepEqual(requests,['10m',0,'10m'])
})

test('hands-free maintenance stops on cancellation and skips a paused listener',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const router=new Router()
  const controller=new AbortController()
  let ready=false,checks=0
  t.mock.method(router,'warmChat',async(signal,available,canWarm)=>{
    if(canWarm())checks++
  })
  router.listenForChat(controller.signal,()=>ready)
  const settle=()=>new Promise(resolve=>setImmediate(resolve))
  await settle()
  assert.equal(checks,0)
  ready=true
  t.mock.timers.tick(12000)
  await settle()
  assert.equal(checks,1)
  controller.abort()
  t.mock.timers.tick(24000)
  await settle()
  assert.equal(checks,1)
})
