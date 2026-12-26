import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'

buildSync({entryPoints:['core/personal.ts'],bundle:true,platform:'node',outfile:'dist/personal.cjs'})
const {Personal,personality,signature}=createRequire(import.meta.url)('../dist/personal.cjs')
const fake={encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()}
const sample=Int16Array.from({length:16000},(_,i)=>Math.sin(i/8)*15000)
const other=Int16Array.from({length:16000},(_,i)=>Math.sin(i/2)*15000)
const request={action:'enroll',consent:true,name:'Sam',samples:[sample,sample],questions:false}
const recognize=async()=> 'Hey Jarvis, nice to meet you!'

test('Tone respects situations and rejects unrecognized preferences',async()=>{
  const p=new Personal(':memory:',fake)
  assert.equal(p.style(),'Cinematic')
  assert.match(personality(p.style(),'hello'),/dry wit/)
  assert.doesNotMatch(personality(p.style(),'I am stressed'),/dry wit/)
  assert.match(personality('Warm','I finally fixed it'),/achievement/)
  assert.match(personality('Direct','review my plan'),/tradeoff/)
  await assert.rejects(p.act({action:'style',style:'untrusted'},recognize))
  assert.equal((await p.act({action:'style',style:'Warm'},recognize)).style,'Warm')
  p.close()
})
test('Enrollment requires consent, two matching spoken phrases and an active request',async()=>{
  const p=new Personal(':memory:',fake)
  let called=false
  await assert.rejects(p.act({...request,consent:false},async()=>{called=true}))
  assert.equal(called,false)
  await assert.rejects(p.act(request,async()=> 'wrong phrase'))
  await assert.rejects(p.act({...request,samples:[sample]},recognize))
  await assert.rejects(p.act({...request,samples:[sample,other]},recognize))
  assert.throws(()=>signature(new Int16Array(16000)))
  const controller=new AbortController()
  await assert.rejects(p.act(request,()=>{controller.abort();return recognize()},controller.signal))
  assert.deepEqual(p.list().friends,[])
  p.close()
})
test('Guest defaults, unknown voices, access revocation and removal',async()=>{
  const p=new Personal(':memory:',fake)
  const [friend]=(await p.act(request,recognize)).friends
  assert.deepEqual(friend,{id:1,name:'Sam',questions:false})
  assert.equal(p.match(signature(other)),undefined)
  await assert.rejects(p.act({...request,name:'Pat'},recognize))
  await p.act({action:'access',id:1,questions:true},recognize)
  assert.equal(p.match(signature(sample)).questions,true)
  await p.act({action:'access',id:1,questions:false},recognize)
  assert.equal(p.match(signature(sample)).questions,false)
  await p.act({action:'remove',id:1},recognize)
  assert.equal(p.match(signature(sample)),undefined)
  await assert.rejects(p.act({action:'access',id:1,questions:true},recognize))
  p.close()
})
