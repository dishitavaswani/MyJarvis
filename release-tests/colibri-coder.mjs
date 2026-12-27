import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'

test('Real OpenCode completes a dependency task against a loopback Colibri fixture',async()=>{
  buildSync({stdin:{contents:"export {router} from './core/models';export {propose} from './workers/coding'",resolveDir:process.cwd()},
    bundle:true,platform:'node',outfile:'dist/colibri-coder.cjs'})
  const {router,propose}=createRequire(import.meta.url)('../dist/colibri-coder.cjs')
  const model='fixture'
  const sent=[]
  const server=createServer(async(req,res)=>{
    if(req.url==='/v1/models'){
      res.setHeader('Content-Type','application/json')
      return res.end(JSON.stringify({data:[{owned_by:'colibri',id:model,created:1,context_length:8192,capabilities:['chat']}]}))
    }
    if(req.url!=='/v1/chat/completions'){res.writeHead(404);return res.end()}
    let raw=''
    for await(const part of req)raw+=part
    const body=JSON.parse(raw)
    if(!body.stream){
      const content=raw.includes('Correct this')?'return x + y;':'["design","build","launch"]'
      res.setHeader('Content-Type','application/json')
      return res.end(JSON.stringify({choices:[{message:{content},finish_reason:'stop'}]}))
    }
    assert.equal(body.tools?.length??0,0)
    sent.push(body.model)
    res.setHeader('Content-Type','text/event-stream')
    const send=(delta,finish_reason)=>res.write('data: '+JSON.stringify({id:'fixture',object:'chat.completion.chunk',created:1,model,choices:[{index:0,delta,finish_reason}]})+'\n\n')
    send({role:'assistant',content:'export const sample = 42;'},null)
    send({},'stop')
    res.end('data: [DONE]\n\n')
  })
  server.listen(8000,'127.0.0.1')
  await once(server,'listening')
  try{
    router.init(':memory:')
    await router.colibri('scan')
    const result=await router.colibri('enable')
    assert.ok(result.enabled,result.message)
    const source=await propose({blueprint:{}},{file:'sample.js',goal:'Export sample',dependsOn:['index.html']},{},'',AbortSignal.timeout(35000))
    assert.equal(source,'export const sample = 42;')
    assert.deepEqual(sent,[model],'Only the proposal should need a generation request')
  }finally{server.close();server.closeAllConnections()}
})
