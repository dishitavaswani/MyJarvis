import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {join,resolve} from 'node:path'
const require=createRequire(import.meta.url)
buildSync({entryPoints:['core/models.ts'],bundle:true,platform:'node',outfile:'dist/models.cjs'})
const {Router,eligible,score}=require('../dist/models.cjs')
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
