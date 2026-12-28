import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'

test('draft check matches full history lookup for a long Main conversation',async()=>{
  mkdirSync('.test-run',{recursive:true})
  const folder=mkdtempSync(resolve('.test-run','draft-cost-'))
  const outfile=join(folder,'store.mjs')
  await build({entryPoints:['core/store.ts'],platform:'node',format:'esm',bundle:true,outfile})
  const {Chat}=await import(pathToFileURL(outfile).href)
  const chat=new Chat(':memory:')
  for(let i=0;i<1000;i++)chat.complete(1,'Question '+i,'Answer '+i,[])
  const full=()=>Boolean(chat.load(1).draft)
  const direct=()=>chat.hasDraft(1)
  assert.equal(full(),false)
  assert.equal(direct(),false)
  chat.save(1,'unfinished')
  const measure=fn=>{
    const start=performance.now()
    assert.equal(fn(),true)
    return performance.now()-start
  }
  const old=[],now=[]
  for(let i=0;i<51;i++){
    if(i%2)now.push(measure(direct))
    old.push(measure(full))
    if(!(i%2))now.push(measure(direct))
  }
  const median=values=>values.sort((a,b)=>a-b)[25].toFixed(3)
  console.log('Median draft check in ms', {full:median(old),direct:median(now)})
  assert.equal(chat.load(1).draft,'unfinished')
  assert.equal(chat.load(1).messages.length,2000)
})
