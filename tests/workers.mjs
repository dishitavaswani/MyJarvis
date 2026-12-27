import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,linkSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {setTimeout as delay} from 'node:timers/promises'
import {execFileSync} from 'node:child_process'

const require=createRequire(import.meta.url)
buildSync({entryPoints:['core/coordinator.ts','core/store.ts','workers/verify.ts'],outdir:'dist/test',
  outbase:'.',platform:'node',bundle:true})
const {Coordinator}=require('../dist/test/core/coordinator.js')
const {Chat}=require('../dist/test/core/store.js')
const html='<html><head><title>Demo</title></head><body>Hello</body></html>'
const jobs=[{file:'index.html',goal:'Show hello'},{file:'app.js',goal:'Support interaction'}]

function setup(){
  mkdirSync('.test-run',{recursive:true})
  const folder=mkdtempSync(resolve('.test-run','run-'))
  const path=join(folder,'state.sqlite')
  const chat=new Chat(path)
  const blueprint={goal:'Demo',scope:'Local web',exclusions:'Cloud',checks:'Render hello',design:'Plain',
    questions:'None',architecture:'HTML',summary:'Test',milestones:'Build'}
  const plan=chat.plans.approve(1,0,'Demo',folder,blueprint)
  const project=plan.project
  chat.plans.start(project,1)
  function coordinator(tools,real=false){
    return new Coordinator(new DatabaseSync(path),chat.plans,{
      assign:async()=>jobs,propose:async()=>html,...(real?{}:{verify:async()=>'',buildSite:async()=>['Test build']}),...tools})
  }
  return {folder,project,coordinator,chat,blueprint}
}
async function wait(worker,id,state){
  for(let i=0;i<3000;i++){
    const run=worker.status(id)
    if(run?.state===state)return run
    if(['Blocked','Exhausted','Checked'].includes(run?.state))assert.fail(run.detail)
    await delay(10)
  }
  assert.fail(JSON.stringify(worker.status(id)))
}

test('Interrupted check resumes without regenerating a proposal or resetting repair limits',async()=>{
  const {coordinator,project,folder}=setup()
  const file=join(folder,'app.js')
  writeFileSync(file,'owner')
  let calls=0
  const propose=async(_,task)=>task.file==='index.html'?html:'bad'+(++calls)
  const first=coordinator({propose,verify:async(name,source)=>{
    if(source==='bad2')await new Promise(()=>{})
    return name==='app.js'?'syntax':''
  }})
  first.start(project,1)
  await wait(first,project,'Checking')
  const second=coordinator({propose,verify:async()=>'syntax'})
  assert.equal(second.status(project).state,'Paused')
  second.control(project,1,'resume')
  const run=await wait(second,project,'Exhausted')
  assert.equal(calls,3)
  assert.deepEqual(run.tasks[1].attempts.map(a=>a.source),['bad1','bad2','bad3'])
  assert.deepEqual(run.working,{'index.html':html,'app.js':'owner'})
  assert.equal(readFileSync(file,'utf8'),'owner')
  assert.throws(()=>second.control(project,1,'resume'))
})
test('Pause, resume, preserve owner edits and show both sides of a conflict',async()=>{
  const {coordinator,project,folder}=setup()
  const file=join(folder,'index.html')
  writeFileSync(file,'existing')
  const worker=coordinator({assign:async()=>jobs.slice(0,1),propose:async()=>{
    writeFileSync(file,'new edit')
    return html
  }})
  worker.start(project,1)
  worker.control(project,1,'pause')
  worker.control(project,1,'resume')
  const run=await wait(worker,project,'Conflict')
  assert.equal(run.baseline['index.html'],'existing')
  assert.equal(run.conflicts['index.html'],'new edit')
  assert.equal(run.working['index.html'],html)
  assert.equal(readFileSync(file,'utf8'),'new edit')
  writeFileSync(file,'existing')
  worker.control(project,1,'recheck')
  await wait(worker,project,'Checked')
  assert.equal(readFileSync(file,'utf8'),'existing')
})
test('Unsupported paths, hard links and stale approvals stop dispatch',async()=>{
  const {coordinator,project,folder,chat,blueprint}=setup()
  const worker=coordinator({assign:async()=>[{file:'../outside',goal:'read'}]})
  worker.start(project,1)
  await wait(worker,project,'Blocked')
  const unsafe=join(folder,'index.html')
  writeFileSync(unsafe,'old')
  linkSync(unsafe,join(folder,'alias'))
  const next=coordinator({})
  next.control(project,1,'resume')
  assert.match((await wait(next,project,'Blocked')).detail,/unsafe/)
  chat.plans.approve(project,1,'Demo',folder,blueprint)
  assert.throws(()=>next.control(project,1,'resume'))
})
test('Windows verification parses valid and broken scripts without executing them',()=>{
  function check(file,source){
    return JSON.parse(execFileSync('python.exe',['-I','-B','workers/check.py'],{input:JSON.stringify({file,source})}).toString())
  }
  assert.equal(check('app.js','throw Error("must never run")'),'')
  assert.match(check('server.mjs','const = 1'),/SyntaxError/)
  assert.equal(check('index.html',html),'')
  assert.match(check('styles.css','body {'),/balanced/)
  execFileSync('python.exe',['-I','-B','phase1/isolation.py'])
})

test('Offline site build installs pinned assets, checks references and refuses system actions',()=>{
  function build(files){
    return JSON.parse(execFileSync('python.exe',['-I','-B','workers/check.py'],{input:JSON.stringify({files})}).toString())
  }
  const files={'index.html':'<script src="vendor/lodash.min.js"></script><script src="src/site.js"></script>',
    'src/site.js':'throw Error("never evaluate generated code")',
    'package.json':JSON.stringify({dependencies:{lodash:'4.18.1'}})}
  const result=build(files)
  assert.match(result[0],/Installed lodash/)
  assert.match(result[1],/Built 3 static assets/)
  assert.match(build({...files,'package.json':'{"scripts":{"build":"shutdown /?"}}'}),/Blocked package/)
  assert.match(build({...files,'package.json':'{"dependencies":{"unknown":"latest"}}'}),/Outside dependency/)
  assert.match(build({'../escape.js':'oops'}),/unsafe/)
  assert.match(build({'index.html':'<script src="missing.js"></script>'}),/Missing/)
})

test('Nested web changes use staged context and reject unsafe or ambiguous assignments',async()=>{
  const {coordinator,project,folder}=setup()
  mkdirSync(join(folder,'src'))
  const file=join(folder,'src','panel.js')
  writeFileSync(file,'const old=1')
  writeFileSync(join(folder,'home.html'),html)
  for(const paths of [['src/../x.js'],['C:/temp.js'],['CON.js'],['system.ps1'],['x.js','X.js'],['node_modules/x.js']]){
    const worker=coordinator({assign:async()=>paths.map(file=>({file,goal:'test'}))})
    if(!worker.status(project))worker.start(project,1)
    else worker.control(project,1,'resume')
    assert.match((await wait(worker,project,'Blocked')).detail,/outside/)
  }
  const worker=coordinator({assign:async()=>[{file:'src/panel.js',goal:'edit'}],
    propose:async(_,task,files)=>{
      assert.equal(files[task.file],'const old=1')
      assert.equal(files['home.html'],html)
      return 'const updated=2'
    }})
  worker.control(project,1,'resume')
  const run=await wait(worker,project,'Checked')
  assert.equal(run.working['src/panel.js'],'const updated=2')
  assert.equal(readFileSync(file,'utf8'),'const old=1')
})

test('Dependency and runtime errors repair only assigned files, then lessons require consent',async()=>{
  const {coordinator,project,folder,chat,blueprint}=setup()
  const manifest={file:'package.json',goal:'Install offline dependency'}
  const calls=[]
  const tools={
    assign:async()=>[manifest,...jobs],
    propose:async(_,task,files,instruction)=>{
      calls.push([task.file,instruction])
      if(task.file===manifest.file)
        return JSON.stringify({dependencies:{lodash:instruction?'4.18.1':'0.0.1'}})
      if(task.file==='index.html')return html.replace('</body>','<script src="vendor/lodash.min.js"></script><script src="app.js"></script></body>')
      return instruction?'document.body.textContent=_.capitalize("ready")':'throw new SyntaxError("private message")'
    }}
  const worker=coordinator(tools,true)
  worker.start(project,1)
  const run=await wait(worker,project,'Checked')
  assert.deepEqual(calls.map(c=>c[0]),['package.json','index.html','app.js','package.json','app.js'])
  assert.match(calls[3][1],/dependency/)
  assert.match(calls[4][1],/Chrome.*syntax/)
  assert.doesNotMatch(calls[4][1],/private message/)
  assert.match(run.evidence.join(' '),/Chrome rendered/)
  assert.equal(run.lesson,undefined)
  assert.match(run.suggestion,/lodash/)
  const db=new DatabaseSync(join(folder,'state.sqlite'),{readOnly:true})
  assert.equal(db.prepare('SELECT count(*) AS n FROM lessons').get().n,0)
  assert.equal(JSON.parse(db.prepare('SELECT snapshot FROM runs').get().snapshot).suggestion,undefined)
  db.close()
  worker.control(project,1,'learn')
  const next=coordinator({assign:async()=>jobs.slice(0,1),propose:async(_,task,files,hint)=>{
    assert.equal(hint,run.suggestion)
    return html
  }})
  assert.equal(next.status(project).lesson,run.suggestion)
  chat.plans.approve(project,1,'Demo',folder,blueprint)
  chat.plans.start(project,2)
  next.start(project,2)
  await wait(next,project,'Checked')
  next.control(project,2,'forget')
  assert.equal(coordinator({}).status(project).lesson,undefined)
})

test('Two unsuccessful dependency repairs restore the original snapshot and survive restart',async()=>{
  const {coordinator,project,folder}=setup()
  const path=join(folder,'package.json')
  writeFileSync(path,'{}')
  let count=0
  const worker=coordinator({assign:async()=>[{file:'package.json',goal:'install'}],
    propose:async()=>JSON.stringify({dependencies:{lodash:String(++count)}})},true)
  worker.start(project,1)
  const run=await wait(worker,project,'Exhausted')
  assert.equal(count,3)
  assert.equal(run.working['package.json'],'{}')
  assert.equal(readFileSync(path,'utf8'),'{}')
  assert.ok(run.tasks[0].attempts.every(a=>a.error.includes('dependency')))
  const restored=coordinator({})
  assert.deepEqual(restored.status(project).tasks,run.tasks)
  assert.throws(()=>restored.control(project,1,'resume'))
  assert.throws(()=>restored.control(project,1,'learn'))
})

test('Chrome failure in an unassigned script stops for scope review',async()=>{
  const {coordinator,project,folder}=setup()
  const script=join(folder,'outsideTask.js')
  const source='throw Error("do not include in feedback")'
  writeFileSync(script,source)
  let calls=0
  const worker=coordinator({assign:async()=>jobs.slice(0,1),propose:async()=>{
    calls++
    return html.replace('</body>','<script src="outsideTask.js"></script></body>')
  }},true)
  worker.start(project,1)
  const run=await wait(worker,project,'Blocked')
  assert.match(run.detail,/Review scope before changing outsideTask.js/)
  assert.equal(calls,1)
  assert.equal(readFileSync(script,'utf8'),source)
})

test('Custom preview requires review, protects edits and versions later changes',async()=>{
  const {coordinator,project,folder,chat,blueprint}=setup()
  const page=html.replace('Hello','<button id="press" onclick="this.textContent=123">Click</button>')
  const tools={assign:async()=>jobs.slice(0,1),propose:async()=>page}
  const worker=coordinator(tools,true)
  worker.start(project,1)
  try{
    const checked=await wait(worker,project,'Checked')
    assert.ok(checked.reviewable)
    await assert.rejects(worker.review(project,1),/Open/)
    await worker.review(project,1,async()=>assert.fail('No external server'))
    const source=join(folder,'index.html')
    writeFileSync(source,'Owner change')
    assert.equal((await worker.review(project,1)).state,'Conflict')
    assert.equal(readFileSync(source,'utf8'),'Owner change')
    writeFileSync(source,page)
    worker.control(project,1,'recheck')
    await wait(worker,project,'Checked')
    await assert.rejects(worker.review(project,1),/Open/)
    await worker.review(project,1,async()=>{})
    const first=await worker.review(project,1)
    assert.equal(first.state,'Applied')
    assert.equal(readFileSync(join(first.applied,'index.html'),'utf8'),page)
    await worker.shutdown()
    async function next(revision){
      chat.plans.approve(project,revision-1,'Demo',folder,{...blueprint,checks:'@browser click #press\n@browser contains #press 123'})
      chat.plans.start(project,revision)
      const manager=coordinator({...tools,propose:async()=>page.replace('Demo','Demo '+revision)},true)
      manager.start(project,revision)
      return manager
    }
    const update=await next(2)
    const applied=await wait(update,project,'Applied')
    assert.notEqual(first.applied,applied.applied)
    assert.match(applied.evidence.join(' '),/2 approved interaction/)
    const edited=join(applied.applied,'index.html')
    writeFileSync(edited,'Owner edit to applied copy')
    const conflict=await wait(await next(3),project,'Conflict')
    assert.equal(conflict.conflicts['index.html'],'Owner edit to applied copy')
    assert.equal(readFileSync(edited,'utf8'),'Owner edit to applied copy')
  }finally{await worker.shutdown()}
})

test('Failed interaction drives a bounded repair before custom review',async()=>{
  const {coordinator,project,chat,folder,blueprint}=setup()
  chat.plans.approve(project,1,'Demo',folder,{...blueprint,checks:'@browser contains #notice Saved'})
  chat.plans.start(project,2)
  const worker=coordinator({assign:async()=>jobs.slice(0,1),propose:async(_,task,files,feedback)=>
    html.replace('Hello','<p id="notice">'+(feedback?'Saved':'Pending')+'</p>')},true)
  worker.start(project,2)
  const run=await wait(worker,project,'Checked')
  assert.equal(run.tasks[0].attempts.length,2)
  assert.match(run.tasks[0].attempts[0].error,/Browser step 1/)
  assert.ok(run.reviewable)
})

test('Managers order a dependency tree and share only checked inputs with temporary specialists',async()=>{
  const {coordinator,project}=setup()
  const calls=[]
  const markup=html.replace('Hello','<p id="total" class="amount">Hello</p>')
  const worker=coordinator({
    assign:async()=>[
      {file:'summary.js',goal:'Compute monetary totals',dependsOn:['ledger.js','styles.css']},
      {file:'ledger.js',goal:'Persist records',dependsOn:['index.html']},
      {file:'styles.css',goal:'Style page',dependsOn:['index.html']},
      jobs[0]
    ],
    propose:async(_,task,files)=>{
      calls.push(task.file)
      if(task.file==='ledger.js'){
        assert.match(task.brief,/Persistence/)
        assert.equal(files['index.html'],markup)
        assert.match(task.brief,/#total/)
        assert.doesNotMatch(task.brief,/\.amount/)
        assert.ok(!Object.hasOwn(files,'styles.css'))
      }
      if(task.file==='styles.css'){
        assert.ok(!Object.hasOwn(files,'ledger.js'))
        assert.match(task.brief,/#total .amount/)
      }
      if(task.file==='summary.js'){
        assert.match(task.brief,/Currency/)
        assert.equal(files['ledger.js'],'ledger.js')
        assert.equal(files['styles.css'],'styles.css')
      }
      return task.file==='index.html'?markup:task.file
    }
  })
  worker.start(project,1)
  const run=await wait(worker,project,'Checked')
  assert.deepEqual(calls,['index.html','ledger.js','styles.css','summary.js'])
  assert.deepEqual(run.tasks.map(t=>t.delegation.manager),['Interface','Application','Interface','Application'])
  assert.deepEqual(run.tasks.map(t=>t.delegation.temporary),[false,true,false,true])
  assert.deepEqual(run.tasks[3].delegation.received,[{file:'ledger.js',attempt:1},{file:'styles.css',attempt:1}])
  assert.deepEqual(coordinator({}).status(project).tasks,run.tasks)
})

test('Unknown, self and cyclic dependencies stop before any proposal',async()=>{
  for(const edges of [[['lost.js'],[]],[['index.html'],[]],[['app.js'],['index.html']]]){
    const {coordinator,project}=setup()
    let calls=0
    const worker=coordinator({assign:async()=>jobs.map((job,i)=>({...job,dependsOn:edges[i]})),
      propose:async()=>{calls++;return html}})
    worker.start(project,1)
    assert.match((await wait(worker,project,'Blocked')).detail,/dependency/i)
    assert.equal(calls,0)
  }
})

test('Lead escalates failed prerequisite, preserves every attempt and never dispatches dependents',async()=>{
  const {coordinator,project}=setup()
  const calls=[]
  const worker=coordinator({assign:async()=>[jobs[1],jobs[0]],propose:async(_,task)=>{
    calls.push(task.file)
    return html
  },verify:async()=>'Invalid document'})
  worker.start(project,1)
  const run=await wait(worker,project,'Exhausted')
  assert.deepEqual(calls,['index.html','index.html','index.html'])
  assert.equal(run.tasks[1].delegation.calls,0)
  assert.equal(run.tasks[0].attempts.length,3)
  assert.deepEqual(run.escalation,{file:'index.html',manager:'Interface',specialist:'Markup',reason:'Invalid document'})
  assert.equal(worker.summaries()[0].attention,'index.html')
  assert.equal(coordinator({}).status(project).escalation.reason,'Invalid document')
})

test('Dispatch and generated byte limits survive restart and block runaway workers',async()=>{
  const {coordinator,project}=setup()
  let count=0
  const make=()=>coordinator({propose:async()=>{count++;throw Error('Unavailable')}})
  const first=make()
  first.start(project,1)
  await wait(first,project,'Blocked')
  const second=make()
  second.control(project,1,'resume')
  await wait(second,project,'Blocked')
  const last=make()
  last.control(project,1,'resume')
  const run=await wait(last,project,'Exhausted')
  assert.equal(count,3)
  assert.equal(run.tasks[0].delegation.calls,3)
  assert.match(run.escalation.reason,/dispatch budget/)
  assert.throws(()=>last.control(project,1,'resume'))
  const other=setup()
  const large=other.coordinator({assign:async()=>Array.from({length:4},(_,i)=>({file:'file'+i+'.js',goal:'Build'})),
    propose:async()=>'é'.repeat(90000)})
  large.start(other.project,1)
  const stopped=await wait(large,other.project,'Exhausted')
  assert.match(stopped.escalation.reason,/source budget/)
  assert.equal(stopped.budget.bytes,540000)
  assert.equal(stopped.tasks[3].delegation.calls,0)
  assert.equal(stopped.working['file2.js'],null)
})

test('Repeated planning failures stop at the persisted planning limit',async()=>{
  const {coordinator,project}=setup()
  let calls=0
  for(let i=0;i<=8;i++){
    const worker=coordinator({assign:async()=>{calls++;return []}})
    if(i===0)worker.start(project,1)
    else worker.control(project,1,'resume')
    const run=await wait(worker,project,i===8?'Exhausted':'Blocked')
    if(i===8)assert.match(run.escalation.reason,/Planning budget/)
  }
  assert.equal(calls,8)
})
