import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'

buildSync({entryPoints:['core/noca.ts'],bundle:true,platform:'node',outfile:'dist/noca-test.cjs'})
const {inspect,planInspection}=createRequire(import.meta.url)('../dist/noca-test.cjs')
const input={mode:'live',target:'lite-1',check:'all',explain:false}
const response=(body,status_code=200)=>JSON.stringify({data:{status_code,body}})
const signal=new AbortController().signal

test('NOCA only constructs fixed read requests with a single safe target',()=>{
  for(const target of ['','--help','ubuntu;id','../../x','x $y','bad/name','a'.repeat(64),null])
    assert.throws(()=>planInspection({...input,target}))
  for(const check of ['__proto__','constructor','click','/command/run',null])
    assert.throws(()=>planInspection({...input,check}))
  const steps=planInspection({...input,path:'/command/run',method:'POST'})
  assert.deepEqual(steps.map(s=>s.args[8]),['/accessibility/windows','/session/count','/command/working-directory'])
  for(const s of steps)assert.deepEqual(s.args.slice(0,7),['task','send','lite-1','--service',s.service,'--method','GET'])
})

test('NOCA demo stays offline and live summaries exclude target text and headers',async()=>{
  const demo=await inspect({...input,mode:'demo'},signal,assert.fail,assert.fail)
  assert.equal(demo.source,'Simulation')
  assert.deepEqual(demo.findings.map(f=>f.value),['2','1','/home/demo/project'])
  const results=[{roots:[{title:'secret'}]},{count:0},{working_directory:'/home/private'}]
  const live=await inspect({...input,explain:true},signal,async()=>response(results.shift()),async summary=>{
    assert.deepEqual(JSON.parse(summary),{computer:1,browser:0,terminal:'available'})
    return 'B'
  })
  assert.equal(live.explanation,'The desktop shows 1 accessibility entry and no registered browser sessions. The workspace reported its working directory.')
  assert.doesNotMatch(JSON.stringify(live),/secret/)
})

test('NOCA rejects HTTP errors, unexpected shapes, invalid numbers and oversized output',async()=>{
  for(const raw of [response(1,403),response(-1),response('3'),response({count:1.2}),
    '{"ok":false,"data":{"status_code":200,"body":1}}','malformed','x'.repeat(262145)])
    await assert.rejects(inspect({...input,check:'browser'},signal,async()=>raw,assert.fail))
  await assert.rejects(inspect({...input,check:'terminal'},signal,async()=>response('/home/ok\nspoof'),assert.fail))
})

test('a stopped inspection discards late output and never runs the next check',async()=>{
  const controller=new AbortController()
  let calls=0
  await assert.rejects(inspect({...input,explain:true},controller.signal,async()=>{
    calls++
    controller.abort()
    return response([])
  },assert.fail),{name:'AbortError'})
  assert.equal(calls,1)
})

test('Only checked facts survive invented prose or an unavailable model',async()=>{
  for(const [check,body,expected] of [
    ['computer',[],'The desktop has no accessibility entries.'],
    ['browser',2,'The desktop has 2 registered browser sessions.'],
    ['terminal','/private','The working directory is listed above.']
  ]){
    for(const choose of [async()=>'A',async()=>'Ready, one terminal',async()=>{throw Error('offline')}]){
      const report=await inspect({...input,check,explain:true},signal,async()=>response(body),choose)
      assert.equal(report.explanation.replace(/^Local summary: /,''),expected)
    }
  }
})

test('NOCA 0.0.2 direct responses bind the request and discard private fields',async()=>{
  const sample={service:'computer',method:'GET',mutating:false,path:'/accessibility/windows',
    status_code:200,body:{ok:true,data:{roots:[{app_name:'private'},{}],truncated:false}}}
  const replies=[sample,{...sample,service:'browser',path:'/session/count',body:{active_sessions:0,max_sessions:8}},
    {...sample,service:'terminal',path:'/command/working-directory',body:{working_directory:'/home/lab'}}]
  const report=await inspect({...input,explain:true},signal,async()=>JSON.stringify(replies.shift()),async text=>{
    assert.deepEqual(JSON.parse(text),{computer:2,browser:0,terminal:'available'})
    return 'A'
  })
  assert.deepEqual(report.findings.map(f=>f.value),['2','0','/home/lab'])
  assert.doesNotMatch(JSON.stringify(report),/private/)
  for(const change of [{mutating:true},{method:'POST'},{service:'browser'},{path:'/wrong'},{status_code:503},
    {body:{...sample.body,ok:false}},{body:{data:{roots:[],truncated:true}}}]){
    await assert.rejects(inspect({...input,check:'computer'},signal,async()=>JSON.stringify({...sample,...change}),assert.fail))
  }
})
