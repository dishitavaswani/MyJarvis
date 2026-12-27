import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {freemem} from 'node:os'
import {strict as assert} from 'node:assert'

// Explicit opt-in only. No pull, installation, profile access or routing changes.
const [engine,id]=process.argv.slice(2)
assert.ok(['ollama','colibri'].includes(engine)&&id,'Specify engine and already served model ID')
buildSync({stdin:{contents:"export {chatCompletion} from './core/models';export {inspectColibri} from './core/colibri'",resolveDir:process.cwd()},
  bundle:true,platform:'node',outfile:'dist/bench.cjs'})
const {chatCompletion,inspectColibri}=createRequire(import.meta.url)('../dist/bench.cjs')
let name=id
if(engine==='colibri'){
  const model=await inspectColibri()
  assert.equal(model.name,'Colibri | '+id)
  name=model.name
}else{
  const tags=await fetch('http://127.0.0.1:11434/api/tags',{redirect:'error',signal:AbortSignal.timeout(5000)})
  const item=(await tags.json()).models.find(m=>m.name===id)
  assert.ok(item&&!item.remote_model&&!item.remote_host&&!/cloud/i.test(id))
  assert.ok(freemem()>item.size*1.18+3*2**30,'Insufficient memory')
}
const cases=[
  ['chat','Reply with only the number of minutes in two hours.',/^120[.!]?$/],
  ['plan','Return just a JSON array of these words ordered by dependency: launch, design, build. Design comes first. Launch requires build.',/^\[\s*"design"\s*,\s*"build"\s*,\s*"launch"\s*\]$/],
  ['code','Correct this JavaScript line so it adds x and y. Output only the corrected line without markdown: return x - y;',/^return\s+x\s*\+\s*y;?$/]
]
const results=[]
for(let round=0;round<=3;round++){
  for(const [task,content,pattern] of cases){
    assert.ok(freemem()>=4*2**30,'Low RAM')
    const start=performance.now()
    const answer=await chatCompletion(name,{messages:[{role:'user',content}],options:{temperature:0,num_ctx:4096,num_predict:64}})
    const ms=Math.round(performance.now()-start)
    const result={round,task,ms,pass:pattern.test(answer)}
    console.log(JSON.stringify(result))
    if(round)results.push(result)
  }
}
console.log(engine,id,cases.map(([task])=>{
  const rows=results.filter(r=>r.task===task).sort((a,b)=>a.ms-b.ms)
  return task+' '+rows.filter(r=>r.pass).length+'/3 '+rows[1].ms+'ms'
}).join(', '))
