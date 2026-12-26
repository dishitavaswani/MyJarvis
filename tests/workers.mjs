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
  function coordinator(tools){
    return new Coordinator(new DatabaseSync(path),chat.plans,{
      assign:async()=>jobs,propose:async()=>html,verify:async()=>'',buildSite:async()=>['Test build'],...tools})
  }
  return {folder,project,coordinator,chat,blueprint}
}
async function wait(worker,id,state){
  for(let i=0;i<200;i++){
    const run=worker.status(id)
    if(run?.state===state)return run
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
