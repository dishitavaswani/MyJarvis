import {lstatSync,realpathSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import type {DatabaseSync} from 'node:sqlite'
import type {Plans} from './plans'
import {assign,propose,targets,type Assignment,type Files} from '../workers/coding'
import {verify} from '../workers/verify'

type Task=Assignment & {attempts:{source:string,error:string}[],candidate?:string}
export type Run={
  project:number,revision:number,updated:number,
  state:'Queued'|'Planning'|'Coding'|'Checking'|'Paused'|'Conflict'|'Blocked'|'Exhausted'|'Checked'|'Superseded',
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
  summaries(){
    return [...this.runs.values()].map(({project,revision,state,updated,index,tasks})=>
      ({project,revision,state,updated,passed:index,total:tasks.length}))
  }
  supersede(project:number){
    const run=this.status(project)
    if(!run)return
    if(this.active?.run===run)this.active.controller.abort()
    this.save(run,'Superseded','A newer plan requires separate authorization.')
  }
  start(project:number,revision:number){
    this.plans.requireDevelopment(project,revision)
    const old=this.status(project)
    if(old?.revision===revision)return
    const run:Run={project,revision,state:'Queued',tasks:[],index:0,baseline:{},working:{},
      checkpoint:null,conflicts:{},detail:'',updated:Date.now()}
    this.runs.set(project,run)
    this.save(run,'Queued','Waiting for lead agent')
    this.pump()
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
    if(!run.tasks.length){
      this.save(run,'Planning','Lead · Qwen 3.5 4B')
      const tasks=await this.tools.assign(plan,signal)
      authorize()
      if(!Array.isArray(tasks)||!tasks.length||tasks.length>targets.length||
        tasks.some(t=>!targets.includes(t.file)||typeof t.goal!=='string'||!t.goal.trim()||t.goal.length>1500)||
        new Set(tasks.map(t=>t.file)).size!==tasks.length)
        throw Error('Unsupported assignment or outside access required. Review scope before continuing.')
      const baseline=Object.fromEntries(tasks.map(t=>[t.file,read(plan.folder,t.file)]))
      run.baseline=baseline
      run.working={...baseline}
      run.tasks=tasks.map(({file,goal})=>({file,goal,attempts:[]}))
    }
    while(run.index<run.tasks.length){
      const task=run.tasks[run.index]
      const last=task.attempts.at(-1)
      authorize()
      if(task.candidate===undefined){
        this.save(run,'Coding','OpenCode · Qwen 2.5 Coder 7B · '+task.file)
        const instruction=last?'Fix this check failure: '+last.error:''
        const source=await this.tools.propose(plan,task,run.working,instruction,signal)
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
