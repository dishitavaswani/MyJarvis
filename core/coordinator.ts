import {readdirSync,lstatSync,realpathSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import type {DatabaseSync} from 'node:sqlite'
import type {Plans} from './plans'
import {assign,propose,supported,type Assignment,type Files} from '../workers/coding'
import {CheckFailure,verify,buildSite} from '../workers/verify'
import {applyBuild,conflicts,names,Preview,template,walkthrough} from './tracker'
import {SitePreview,entry,publish} from './site'
import {delegate,dispatch,handoff,limits,type Budget,type Delegation} from './delegation'
import {tracker} from './preset'

type Task=Assignment & {delegation?:Delegation,attempts:{source:string,error:string}[],candidate?:string}
export type Run={
  project:number,revision:number,updated:number,
  state:'Queued'|'Planning'|'Coding'|'Checking'|'Paused'|'Conflict'|'Blocked'|'Exhausted'|'Checked'|'Superseded'|'Review'|'Applied',
  budget?:Budget,escalation?:{file:string,manager:string,specialist:string,reason:string},
  repairing?:boolean,verified?:Files,suggestion?:string,lesson?:string,
  library?:string,reviewable?:boolean,sourceFolder?:string,original?:Files,
  tracker?:boolean,evidence?:string[],opened?:boolean,applied?:string,
  tasks:Task[],index:number,baseline:Files,working:Files,checkpoint:Files|null,
  conflicts:Files,detail:string
}
const workers={assign,propose,verify,buildSite}

function read(folder:string,file:string){
  if(!supported(file)||realpathSync.native(folder)!==folder)throw Error('Outside workspace. Review the plan and folder.')
  let path=folder
  for(const part of file.split('/')){
    path=join(path,part)
    const entry=lstatSync(path,{throwIfNoEntry:false})
    if(!entry)return null
    if(entry.isSymbolicLink()||realpathSync.native(path)!==path)throw Error('Blocked unsafe path: '+file)
  }
  const stat=lstatSync(path,{throwIfNoEntry:false})
  if(!stat)return null
  if(!stat.isFile()||stat.nlink!==1||stat.size>100000||realpathSync.native(path)!==path)
    throw Error('Blocked unsafe or oversized file: '+file)
  return readFileSync(path,'utf8')
}

function inventory(folder:string){
  const files:Files={}
  let count=0,total=0
  function visit(prefix:string){
    const dir=join(folder,prefix.slice(0,-1))
    if(realpathSync.native(dir)!==dir)throw Error('Blocked unsafe directory')
    for(const item of readdirSync(dir,{withFileTypes:true})){
      if(++count>500)throw Error('Choose a smaller project folder')
      const file=prefix+item.name
      if(item.isDirectory()&&supported(file+'/x.js')&&!item.name.startsWith('Jarvis-plan-'))visit(file+'/')
      else if(supported(file)){
        const source=read(folder,file)
        total+=source?.length??0
        if(++fileCount>32||total>500000)throw Error('Project exceeds static build limits')
        files[file]=source
      }
    }
  }
  let fileCount=0
  visit('')
  return files
}

export class Coordinator{
  readonly preview=new Preview()
  readonly site=new SitePreview()
  private runs=new Map<number,Run>()
  private active?:{run:Run,controller:AbortController}
  constructor(private db:DatabaseSync,private plans:Plans,private tools=workers){
    this.tools={...workers,...tools}
    db.exec('CREATE TABLE IF NOT EXISTS runs(project INTEGER, revision INTEGER, snapshot TEXT, PRIMARY KEY(project,revision))')
    db.exec('CREATE TABLE IF NOT EXISTS lessons(project INTEGER PRIMARY KEY, text TEXT NOT NULL)')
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
  private suggestion(run:Run){
    const repaired=run.tasks.filter(task=>task.attempts.length>1)
    if(run.state!=='Checked'||!repaired.length)return
    return repaired.map(task=>task.file==='package.json'?
      'Use only the offline lodash 4.18.1 dependency with no lifecycle scripts.':
      task.file.endsWith('.html')?'Link only staged scripts and stylesheets and render visible body text.':
      task.file.endsWith('.css')?'Use balanced CSS rules without Markdown fences.':
      'Check JavaScript syntax and ensure DOM targets exist before initialization.'
    ).filter((line,i,all)=>all.indexOf(line)===i).join(' ')
  }
  private lesson(project:number){
    return this.db.prepare('SELECT text FROM lessons WHERE project=?').get(project)?.text as string|undefined
  }
  status(project:number){
    const run=this.runs.get(project)
    return run&&{...run,suggestion:this.suggestion(run),lesson:this.lesson(project)}
  }
  async shutdown(){
    this.active?.controller.abort()
    for(const run of this.runs.values()){
      if(['Queued','Planning','Coding','Checking'].includes(run.state))
        this.save(run,'Paused','Closed during development. Resume to continue.')
    }
    await Promise.all([this.preview.stop(),this.site.stop()])
  }
  summaries(){
    return [...this.runs.values()].map(({project,revision,state,updated,index,tasks,escalation})=>
      ({project,revision,state,updated,passed:index,total:tasks.length,attention:escalation?.file}))
  }
  supersede(project:number){
    const run=this.runs.get(project)
    if(!run)return
    if(run.tracker)void this.preview.stop()
    else void this.site.stop()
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
  private changes(folder:string,run:Run){
    const conflicts:Files={}
    for(const [root,files] of [[folder,run.original??{}],[run.sourceFolder??folder,run.baseline]] as const){
      for(const [name,source] of Object.entries(files)){
        const current=read(root,name)
        if(current!==source&&current!==run.working[name])conflicts[name]=current
      }
    }
    return conflicts
  }
  private applySite(folder:string,run:Run){
    run.conflicts=this.changes(folder,run)
    if(Object.keys(run.conflicts).length){
      run.opened=false
      this.save(run,'Conflict','Owner edits detected. Review both versions before rechecking.')
      return
    }
    run.original??=Object.fromEntries(Object.keys(run.baseline).map(file=>[file,read(folder,file)]))
    run.applied=publish(folder,run)
    this.save(run,'Applied','Applied to '+run.applied)
  }
  async review(project:number,revision:number,open?:(url:string)=>Promise<void>){
    const run=this.runs.get(project)
    if(!run||run.revision!==revision)throw Error('Review unavailable')
    if(!run.tracker){
      const authorize=()=>{
        if(!run.reviewable||!['Checked','Applied'].includes(run.state))throw Error('Review unavailable')
        return this.plans.requireDevelopment(project,revision)
      }
      const plan=authorize()
      if(open){
        const database=this.db.location()
        if(!database)throw Error('Persistent storage unavailable')
        await this.site.open(database,run,authorize)
        authorize()
        run.opened=true
        this.save(run,run.state,run.detail)
      }else{
        if(!run.opened||run.state!=='Checked')throw Error('Open the verified preview first')
        this.applySite(plan.folder,run)
      }
      return this.status(project)!
    }
    if(!['Review','Applied'].includes(run.state))throw Error('Review unavailable')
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
  control(project:number,revision:number,action:'pause'|'resume'|'recheck'|'learn'|'forget'){
    const run=this.runs.get(project)
    if(!run||run.revision!==revision)throw Error('Stale run')
    if(action==='forget'){
      this.db.prepare('DELETE FROM lessons WHERE project=?').run(project)
      return
    }
    const suggestion=this.suggestion(run)
    if(action==='learn'&&suggestion){
      this.plans.requireDevelopment(project,revision)
      this.db.prepare('INSERT OR REPLACE INTO lessons VALUES(?,?)').run(project,suggestion)
      return
    }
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
      if(!controller.signal.aborted){
        const role=run.tasks[run.index]?.delegation
        if(role&&run.state==='Coding'&&role.calls>=limits.dispatches){
          this.overBudget(run,'Specialist dispatch budget exhausted. '+error.message)
        }else this.save(run,'Blocked',error.message)
      }
    }).finally(()=>{
      this.active=undefined
      this.pump()
    })
  }
  private restore(run:Run){
    const prior=run.repairing?run.verified:run.checkpoint
    run.working={...(prior??run.baseline)}
    run.checkpoint=prior??null
    const task=run.tasks[run.index]
    const role=task?.delegation
    if(role)run.escalation={file:task.file,manager:role.manager,specialist:role.specialist,
      reason:task.attempts.at(-1)?.error||'Two repairs failed'}
    this.save(run,'Exhausted','Two repairs failed. Restored '+(prior?'last checked copy.':'original project snapshot.'))
  }
  private overBudget(run:Run,reason:string){
    const task=run.tasks[run.index]
    const role=task?.delegation
    run.escalation={file:task?.file??'Plan',manager:role?.manager??'Planning',specialist:role?.specialist??'Planner',reason}
    run.working={...(run.repairing?run.verified??run.baseline:run.checkpoint??run.baseline)}
    this.save(run,'Exhausted',reason+' Review the plan before starting a new revision.')
  }
  private async execute(run:Run,signal:AbortSignal):Promise<void>{
    const authorize=()=>{
      signal.throwIfAborted()
      return this.plans.requireDevelopment(run.project,run.revision)
    }
    const plan=authorize()
    if(!run.tracker)run.budget??={plans:0,bytes:0}
    if(run.tracker){
      for(const key of ['goal','scope','checks','exclusions','milestones'] as const){
        if(plan.blueprint[key]!==tracker[key])throw Error('The tracker preset supports its original '+key+' only. Revise the plan to use the preset or choose a custom architecture.')
      }
    }
    if(!run.tasks.length){
      if(run.budget){
        if(run.budget.plans>=limits.plans)return this.overBudget(run,'Planning budget exhausted.')
        run.budget.plans++
      }
      this.save(run,'Planning','Lead · assigning work')
      let previous:Files|undefined
      if(!run.tracker){
        const prior=this.db.prepare('SELECT snapshot FROM runs WHERE project=? AND revision<? ORDER BY revision DESC').all(run.project,run.revision)
          .map(row=>JSON.parse(String(row.snapshot)) as Run).find(item=>!item.tracker&&item.applied)
        if(prior){
          previous=prior.verified
          run.sourceFolder=prior.applied
          run.original=prior.original??prior.baseline
        }
      }
      const source=run.sourceFolder??plan.folder
      const existing:Files=run.tracker?{}:previous??inventory(source)
      const tasks=run.tracker?names.map(file=>({file,goal:file==='styles.css'?
        'Return just one CSS :root rule with --accent set to a dark six digit hex color appropriate to the approved design. No other CSS.':
        'Assemble trusted tracker component'})):await this.tools.assign(plan,signal,existing)
      authorize()
      if(!Array.isArray(tasks)||!tasks.length||tasks.length>limits.files||
        tasks.some(t=>!supported(t.file)||typeof t.goal!=='string'||!t.goal.trim()||t.goal.length>1500)||
        new Set(tasks.map(t=>t.file.toLowerCase())).size!==tasks.length)
        throw Error('Unsupported assignment or outside access required. Review scope before continuing.')
      const baseline=Object.fromEntries(tasks.map(t=>[t.file,run.tracker?null:previous?previous[t.file]??null:read(source,t.file)]))
      run.baseline={...existing,...baseline}
      run.working={...run.baseline}
      run.tasks=(run.tracker?tasks:delegate(tasks,plan.blueprint.scope)).map(task=>({...task,attempts:[]}))
    }
    while(run.index<run.tasks.length){
      const task=run.tasks[run.index]
      const last=task.attempts.at(-1)
      authorize()
      if(task.candidate===undefined){
        const role=task.delegation
        let context=run.working
        if(role){
          if(role.calls>=limits.dispatches)return this.overBudget(run,'Specialist dispatch budget exhausted.')
          context=handoff(task,run.tasks,run.working)
          role.calls++
        }
        const worker=role?role.manager+' → '+role.specialist:run.tracker&&task.file!=='styles.css'?'Tracker assembler':'OpenCode'
        this.save(run,'Coding',worker+' · '+task.file)
        const instruction=[last?'Fix this check failure: '+last.error:'',
          !run.tracker&&this.lesson(run.project)].filter(Boolean).join('\n')
        let source:string
        if(run.tracker){
          source=template(task.file)
          if(task.file==='styles.css'){
            const css=await this.tools.propose(plan,task,{},instruction,signal)
            const color=css.match(/--accent\s*:\s*(#[0-9a-f]{6})\b/i)?.[1]
            if(!color)throw Error('OpenCode returned no valid accent. Resume to retry.')
            source+=':root{--accent:'+color+'}'
          }
        }else if(role)source=await dispatch(this.tools.propose,plan,task,context,instruction,signal)
        else source=await this.tools.propose(plan,task,context,instruction,signal)
        authorize()
        if(typeof source!=='string'||source.length>100000)throw Error('Invalid proposal')
        if(run.budget){
          run.budget.bytes+=Buffer.byteLength(source)
          if(run.budget.bytes>limits.bytes)return this.overBudget(run,'Generated source budget exhausted.')
        }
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
        if(run.repairing)run.index=run.tasks.length
        else{
          run.index++
          run.checkpoint={...run.working}
        }
      }else if(task.attempts.length===3){
        this.restore(run)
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
    run.evidence=[]
    this.save(run,'Checking','Building static site in Windows AppContainer')
    try{
      const evidence=await this.tools.buildSite(run.working,signal,plan.blueprint.checks,library=>{authorize();run.library=library})
      authorize()
      run.evidence=evidence
    }catch(error){
      authorize()
      if(!(error instanceof CheckFailure))throw error
      const index=run.tasks.findIndex(task=>task.file===error.file)
      if(index<0)throw Error(error.message+' Review scope before changing '+error.file)
      const task=run.tasks[index]
      task.attempts.at(-1)!.error=error.message
      run.index=index
      run.repairing=true
      if(task.attempts.length>=3)return this.restore(run)
      this.save(run,'Coding','Repairing '+task.file)
      return this.execute(run,signal)
    }
    run.repairing=false
    run.verified={...run.working}
    run.checkpoint={...run.working}
    run.reviewable=!!entry(run)&&run.evidence.some(line=>line.startsWith('Chrome rendered '))
    run.opened=false
    if(run.sourceFolder&&run.reviewable)return this.applySite(plan.folder,run)
    run.conflicts=this.changes(plan.folder,run)
    if(Object.keys(run.conflicts).length)this.save(run,'Conflict','Owner edits overlap. Review both versions and recheck after resolving.')
    else this.save(run,'Checked',run.reviewable?'Checks passed. Try the prototype before applying.':'Source checks passed. No interactive preview.')
  }
}
