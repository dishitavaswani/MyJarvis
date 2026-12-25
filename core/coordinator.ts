import {lstatSync,realpathSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import type {DatabaseSync} from 'node:sqlite'
import type {Plans} from './plans'
import {assign,propose,targets,type Assignment,type Files} from '../workers/coding'
import {verify} from '../workers/verify'
import {applyBuild,conflicts,names,Preview,template,walkthrough} from './tracker'
import {tracker} from './preset'

type Task=Assignment & {attempts:{source:string,error:string}[],candidate?:string}
export type Run={
  project:number,revision:number,updated:number,
  state:'Queued'|'Planning'|'Coding'|'Checking'|'Paused'|'Conflict'|'Blocked'|'Exhausted'|'Checked'|'Superseded'|'Review'|'Applied',
  tracker?:boolean,evidence?:string[],opened?:boolean,applied?:string,
  tasks:Task[],index:number,baseline:Files,working:Files,checkpoint:Files|null,
  conflicts:Files,detail:string
}
const workers={assign,propose,verify}

function read(folder:string,file:string){
  if(!targets.includes(file)||realpathSync.native(folder)!==folder)throw Error('Outside workspace. Review the plan and folder.')
  const path=join(folder,file)
  const stat=lstatSync(path,{throwIfNoEntry:false})
  if(!stat)return null
  if(!stat.isFile()||stat.nlink!==1||stat.size>100000||realpathSync.native(path)!==path)
    throw Error('Blocked unsafe or oversized file: '+file)
  return readFileSync(path,'utf8')
}

export class Coordinator{
  readonly preview=new Preview()
  private runs=new Map<number,Run>()
  private active?:{run:Run,controller:AbortController}
  constructor(private db:DatabaseSync,private plans:Plans,private tools=workers){
    db.exec('CREATE TABLE IF NOT EXISTS runs(project INTEGER, revision INTEGER, snapshot TEXT, PRIMARY KEY(project,revision))')
    const rows=db.prepare('SELECT snapshot FROM runs ORDER BY revision').all()
    for(const row of rows){
      const run:Run=JSON.parse(String(row.snapshot))
      this.runs.set(run.project,run)
      if(['Queued','Planning','Coding','Checking'].includes(run.state))
        this.save(run,'Paused','Interrupted. Resume to continue from the last saved step.')
    }
  }
  private save(run:Run,state:Run['state'],detail:string){
    Object.assign(run,{state,detail,updated:Date.now()})
    this.db.prepare('INSERT OR REPLACE INTO runs VALUES(?,?,?)').run(run.project,run.revision,JSON.stringify(run))
  }
  status(project:number){return this.runs.get(project)}
  async shutdown(){
    this.active?.controller.abort()
    for(const run of this.runs.values()){
      if(['Queued','Planning','Coding','Checking'].includes(run.state))
        this.save(run,'Paused','Closed during development. Resume to continue.')
    }
    await this.preview.stop()
  }
  summaries(){
    return [...this.runs.values()].map(({project,revision,state,updated,index,tasks})=>
      ({project,revision,state,updated,passed:index,total:tasks.length}))
  }
  supersede(project:number){
    const run=this.status(project)
    if(!run)return
    if(run.tracker)void this.preview.stop()
    if(this.active?.run===run)this.active.controller.abort()
    this.save(run,'Superseded','A newer plan requires separate authorization.')
  }
  start(project:number,revision:number){
    const plan=this.plans.requireDevelopment(project,revision)
    const old=this.status(project)
    if(old?.revision===revision)return
    const run:Run={project,revision,state:'Queued',tasks:[],index:0,baseline:{},working:{},
      checkpoint:null,conflicts:{},detail:'',updated:Date.now()}
    run.tracker=plan.blueprint.architecture===tracker.architecture
    this.runs.set(project,run)
    this.save(run,'Queued','Waiting for lead agent')
    this.pump()
  }
  async review(project:number,revision:number,open?:(url:string)=>Promise<void>){
    const run=this.status(project)
    if(!run?.tracker||run.revision!==revision||!['Review','Applied'].includes(run.state))throw Error('Review unavailable')
    const plan=this.plans.requireDevelopment(project,revision)
    if(open){
      const url=await this.preview.open(plan,run)
      this.plans.requireDevelopment(project,revision)
      await open(url)
      this.plans.requireDevelopment(project,revision)
      run.opened=true
      this.save(run,run.state,run.detail)
    }else{
      if(!run.opened||run.state!=='Review')throw Error('Open the verified preview first')
      const path=applyBuild(plan,run)
      run.applied=path
      this.save(run,'Applied','Applied to '+path)
    }
    return run
  }
  control(project:number,revision:number,action:'pause'|'resume'|'recheck'){
    const run=this.status(project)
    if(!run||run.revision!==revision)throw Error('Stale run')
    if(action==='pause'&&['Queued','Planning','Coding','Checking'].includes(run.state)){
      this.save(run,'Paused','Paused by owner')
      if(this.active?.run===run)this.active.controller.abort()
      return
    }
    if((action==='resume'&&['Paused','Blocked'].includes(run.state))||
       (action==='recheck'&&['Conflict','Checked'].includes(run.state))){
      this.plans.requireDevelopment(project,revision)
      this.save(run,'Queued','Waiting for worker')
      this.pump()
      return
    }
    throw Error('Unavailable action')
  }
  private pump(){
    if(this.active)return
    const run=[...this.runs.values()].find(item=>item.state==='Queued')
    if(!run)return
    const controller=new AbortController()
    this.active={run,controller}
    this.execute(run,controller.signal).catch(error=>{
      if(!controller.signal.aborted)this.save(run,'Blocked',error.message)
    }).finally(()=>{
      this.active=undefined
      this.pump()
    })
  }
  private async execute(run:Run,signal:AbortSignal){
    const authorize=()=>{
      signal.throwIfAborted()
      return this.plans.requireDevelopment(run.project,run.revision)
    }
    const plan=authorize()
    if(run.tracker){
      for(const key of ['goal','scope','checks','exclusions','milestones'] as const){
        if(plan.blueprint[key]!==tracker[key])throw Error('The tracker preset supports its original '+key+' only. Revise the plan to use the preset or choose a custom architecture.')
      }
    }
    if(!run.tasks.length){
      this.save(run,'Planning','Lead · Qwen 3.5 4B')
      const tasks=run.tracker?names.map(file=>({file,goal:file==='styles.css'?
        'Return just one CSS :root rule with --accent set to a dark six digit hex color appropriate to the approved design. No other CSS.':
        'Assemble trusted tracker component'})):await this.tools.assign(plan,signal)
      authorize()
      if(!Array.isArray(tasks)||!tasks.length||tasks.length>targets.length||
        tasks.some(t=>!targets.includes(t.file)||typeof t.goal!=='string'||!t.goal.trim()||t.goal.length>1500)||
        new Set(tasks.map(t=>t.file)).size!==tasks.length)
        throw Error('Unsupported assignment or outside access required. Review scope before continuing.')
      const baseline=Object.fromEntries(tasks.map(t=>[t.file,run.tracker?null:read(plan.folder,t.file)]))
      run.baseline=baseline
      run.working={...baseline}
      run.tasks=tasks.map(({file,goal})=>({file,goal,attempts:[]}))
    }
    while(run.index<run.tasks.length){
      const task=run.tasks[run.index]
      const last=task.attempts.at(-1)
      authorize()
      if(task.candidate===undefined){
        const worker=run.tracker&&task.file!=='styles.css'?'Tracker assembler':'OpenCode · Qwen 2.5 Coder 7B'
        this.save(run,'Coding',worker+' · '+task.file)
        const instruction=last?'Fix this check failure: '+last.error:''
        let source:string
        if(run.tracker){
          source=template(task.file)
          if(task.file==='styles.css'){
            const css=await this.tools.propose(plan,task,{},instruction,signal)
            const color=css.match(/--accent\s*:\s*(#[0-9a-f]{6})\b/i)?.[1]
            if(!color)throw Error('OpenCode returned no valid accent. Resume to retry.')
            source+=':root{--accent:'+color+'}'
          }
        }else source=await this.tools.propose(plan,task,run.working,instruction,signal)
        authorize()
        if(typeof source!=='string'||source.length>100000)throw Error('Invalid proposal')
        task.candidate=source
        run.working[task.file]=source
      }
      this.save(run,'Checking','Verifier · '+task.file)
      const error=await this.tools.verify(task.file,task.candidate)
      authorize()
      if(typeof error!=='string')throw Error('Missing verification result')
      task.attempts.push({source:task.candidate,error})
      delete task.candidate
      if(!error){
        run.index++
        run.checkpoint={...run.working}
      }else if(task.attempts.length===3){
        run.working={...(run.checkpoint??run.baseline)}
        this.save(run,'Exhausted',run.checkpoint?'Two repairs failed. Restored last checked copy.':'Two repairs failed. Unfinished. Restored baseline.')
        return
      }
    }
    authorize()
    if(run.tracker){
      run.evidence=[]
      this.save(run,'Checking','Running isolated Chrome walkthrough')
      await walkthrough(run.working,signal,step=>{
        authorize()
        run.evidence!.push(step)
        this.save(run,'Checking','Running isolated Chrome walkthrough')
      })
      authorize()
      const prior=this.db.prepare('SELECT snapshot FROM runs WHERE project=? AND revision<? ORDER BY revision DESC').all(run.project,run.revision)
        .map(row=>JSON.parse(String(row.snapshot)) as Run).find(item=>item.applied)
      run.conflicts=conflicts(plan,prior)
      if(Object.keys(run.conflicts).length)this.save(run,'Conflict','Applied files changed. Resolve your edits before rechecking.')
      else if(prior){
        run.applied=applyBuild(plan,run)
        this.save(run,'Applied','Applied verified update to '+run.applied)
      }else this.save(run,'Review','Walkthrough passed. Try the tracker before applying.')
      return
    }
    run.conflicts={}
    for(const {file} of run.tasks){
      const current=read(plan.folder,file)
      if(current!==run.baseline[file]&&run.working[file]!==run.baseline[file]&&current!==run.working[file])
        run.conflicts[file]=current
    }
    if(Object.keys(run.conflicts).length)this.save(run,'Conflict','Owner edits overlap. Review both versions and recheck after resolving.')
    else this.save(run,'Checked','Static checks passed. Browser review and application pending.')
  }
}
