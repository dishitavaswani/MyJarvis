import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import os from 'node:os'
const require=createRequire(import.meta.url)
buildSync({entryPoints:['core/models.ts','core/colibri.ts'],bundle:true,platform:'node',outdir:'dist/engine',outExtension:{'.js':'.cjs'}})
const {Router,chatCompletion}=require('../dist/engine/models.cjs')
const {providerFor}=require('../dist/engine/colibri.cjs')
const name='Colibri | local/test'
const model={id:'local/test',created:1,owned_by:'colibri',context_length:8192,capabilities:['chat']}
function setup(t){
  const r=new Router()
  r.init(':memory:')
  const state={data:[model],requests:[],calls:[],answer:'["design","build","launch"]'}
  t.mock.method(os,'freemem',()=>16*2**30)
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(options.redirect,'error')
    state.calls.push(url)
    if(url==='http://127.0.0.1:8000/v1/models')return Response.json({data:state.data})
    if(url==='http://127.0.0.1:8000/v1/chat/completions'){
      const body=JSON.parse(options.body)
      state.requests.push(body)
      if(state.fail)throw Error('offline')
      const content=body.messages[0].content.startsWith('Correct')?'return x + y;':state.answer
      return Response.json({choices:[{finish_reason:'stop',message:{content}}]})
    }
    if(url.endsWith('/ps'))return Response.json({models:[]})
    if(url.endsWith('/tags'))return Response.json({models:['qwen3.5:4b','qwen2.5-coder:7b'].map(name=>({name,size:100,digest:name}))})
    throw Error(url)
  })
  return {state,r}
}
test('Colibri requires matching reviewed identity and rejects incompatible metadata',async t=>{
  const {state,r}=setup(t)
  assert.equal((await r.colibri('status')).enabled,false)
  await r.run('deep',async m=>m)
  assert.ok(state.calls.every(url=>url.includes(':11434/')))
  for(const item of [{id:'../x'},{remote_host:'cloud'},{capabilities:['image']},{context_length:100},{owned_by:'other'}]){
    state.data=[{...model,...item}]
    assert.equal((await r.colibri('scan')).ready,false)
  }
  state.data=[model]
  await r.colibri('scan')
  state.data=[{...model,created:2}]
  assert.equal((await r.colibri('enable')).enabled,false)
  assert.equal(state.requests.length,0)
})
test('Hybrid routes, schema translation, cancellation and one Ollama recovery',async t=>{
  const {state,r}=setup(t)
  await r.colibri('scan')
  assert.ok((await r.colibri('enable')).enabled)
  assert.equal(state.requests.length,2)
  const pick=async m=>m
  assert.equal(await r.run('chat',pick),'qwen3.5:4b')
  assert.equal(await r.run('code',pick),'qwen2.5-coder:7b')
  assert.equal(await r.run('code',pick,undefined,true),name)
  assert.deepEqual(providerFor(name),{id:model.id,baseURL:'http://127.0.0.1:8000/v1',provider:'colibri'})
  await r.run('deep',m=>chatCompletion(m,{messages:[{content:'project'}],format:{type:'array'},options:{num_predict:32}}))
  const request=state.requests.at(-1)
  assert.equal(request.response_format.json_schema.schema.type,'array')
  assert.equal(request.max_tokens,32)
  const c=new AbortController()
  await assert.rejects(r.run('plan',async()=>{c.abort();throw Error('cancelled')},c.signal))
  assert.equal(await r.run('plan',pick),name)
  state.fail=true
  const attempts=[]
  await r.run('plan',async m=>{attempts.push(m);if(m===name)return chatCompletion(m,{messages:[]})})
  assert.deepEqual(attempts,[name,'qwen3.5:4b'])
  assert.equal((await r.colibri('status')).enabled,false)
})
test('Insufficient memory, failed probes, changed model and disabling keep content on Ollama',async t=>{
  const {state,r}=setup(t)
  const route=()=>r.run('deep',async m=>m)
  state.answer='bad'
  await r.colibri('scan')
  await r.colibri('enable')
  assert.notEqual(await route(),name)
  await r.colibri('disable')
  state.answer='["design","build","launch"]'
  await r.colibri('scan')
  await r.colibri('enable')
  os.freemem.mock.mockImplementation(()=>3.9*2**30)
  assert.notEqual(await route(),name)
  os.freemem.mock.mockImplementation(()=>16*2**30)
  assert.equal(await route(),name)
  state.data=[]
  assert.notEqual(await route(),name)
  state.data=[model]
  assert.notEqual(await route(),name)
})
test('Streaming excludes hidden reasoning and rejects truncated completion',async t=>{
  const chunk='data: {"choices":[{"delta":{"reasoning_content":"private","content":"Hello"},"finish_reason":"stop"}]}\r\n\r\n'
  let end='data: [DONE]\n\n'
  t.mock.method(globalThis,'fetch',async()=>new Response(chunk+end,{headers:{'Content-Type':'text/event-stream'}}))
  const stream=()=>chatCompletion(name,{},undefined,text=>assert.equal(text,'Hello'))
  assert.equal(await stream(),'Hello')
  end=''
  await assert.rejects(stream())
})
