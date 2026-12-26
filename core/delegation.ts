import type {Assignment,Files,propose} from '../workers/coding'
import type {Plan} from './plans'

export const limits={files:8,plans:8,dispatches:3,bytes:500000}
export type Budget={plans:number,bytes:number}
export type Delegation={
  manager:keyof typeof managers,specialist:string,temporary:boolean,brief:string,dependencies:string[],
  calls:number,received:{file:string,attempt:number}[]
}
type Job=Assignment & {delegation?:Delegation,attempts:{source:string,error:string}[]}

const roles={
  markup:{name:'Markup',brief:'Build semantic markup and stable IDs for the other specialists.'},
  styles:{name:'Styling',brief:'Use the verified markup selectors. Keep the layout responsive.'},
  behavior:{name:'Browser logic',brief:'Match the verified DOM and module interfaces. Handle invalid input.'},
  manifest:{name:'Dependencies',brief:'Use only the approved offline catalog. Never include scripts.'}
}
const expertise=[
  {name:'Persistence',match:/localstorage|persist|storage|offline data/i,brief:'Validate stored values, handle an empty store and restore state on reload.'},
  {name:'Currency',match:/currency|expense|money|monetary/i,brief:'Reject non-finite amounts and compute totals in integer minor units.'},
  {name:'Accessibility',match:/accessibility|screen reader|keyboard navigation|aria-/i,brief:'Preserve keyboard access, visible focus and accessible names.'}
]

type Role=typeof roles[keyof typeof roles]
function specialize(role:Role,focus:string,skills=expertise){
  const selected=skills.filter(skill=>skill.match.test(focus))
  return {
    specialist:selected.length?selected.map(s=>s.name).join(' + ')+' · '+role.name:role.name,
    temporary:selected.length>0,brief:[role,...selected].map(s=>s.brief).join(' ')
  }
}

// Include selectors even when they fall beyond the worker's related-source excerpt.
function selectors(html:string,classes:boolean){
  const names=new Set<string>()
  for(const match of html.matchAll(/\s(id|class)\s*=\s*["']([^"']{1,256})["']/gi)){
    const id=match[1].toLowerCase()==='id'
    if(id||classes)for(const name of match[2].split(/\s+/)){
      if(/^[a-zA-Z][\w-]{0,48}$/.test(name))names.add((id?'#':'.')+name)
      if(names.size>=32)return [...names].join(' ')
    }
  }
  return [...names].join(' ')
}

const managers={
  Interface:{
    assign:(file:string,focus:string)=>file.endsWith('.css')
      ?specialize(roles.styles,focus,expertise.filter(item=>item.name==='Accessibility'))
      :specialize(roles.markup,focus),
    summarize:(html:string)=>selectors(html,true)
  },
  Application:{
    assign:(_file:string,focus:string)=>specialize(roles.behavior,focus),
    summarize:(html:string)=>selectors(html,false)
  },
  Integration:{
    assign:()=>specialize(roles.manifest,'',[]),
    summarize:()=>''
  }
}

function select(file:string):keyof typeof managers{
  if(file==='package.json')return 'Integration'
  return file.endsWith('.css')||file.endsWith('.html')?'Interface':'Application'
}

export function delegate(tasks:Assignment[],scope=''){
  const pending=new Map(tasks.map(task=>[task.file,task]))
  const names=[...pending.keys()]
  const ordered:(Assignment & {delegation:Delegation})[]=[]
  const explicit=tasks.some(task=>task.dependsOn!==undefined)
  const edges=new Map<string,string[]>()
  for(const task of tasks){
    const deps=explicit?(task.dependsOn===undefined?[]:task.dependsOn):names.filter(name=>
      name!==task.file&&(name==='package.json'||name.endsWith('.html')&&/\.(css|m?js)$/.test(task.file)))
    if(!Array.isArray(deps)||deps.length>=tasks.length||new Set(deps).size!==deps.length||
       deps.some(dep=>!pending.has(dep)||dep===task.file))throw Error('Invalid dependency. Use distinct assigned file names.')
    edges.set(task.file,deps)
  }
  while(pending.size){
    const next=[...pending.values()].find(task=>edges.get(task.file)!.every(dep=>!pending.has(dep)))
    if(!next)throw Error('Circular dependency. Review the approved assignments.')
    pending.delete(next.file)
    const manager=select(next.file)
    const focus=[next.goal,next.file,manager==='Application'||tasks.length===1?scope:''].join(' ')
    const specialist=managers[manager].assign(next.file,focus)
    ordered.push({file:next.file,goal:next.goal,delegation:{
      manager,...specialist,
      dependencies:edges.get(next.file)!,calls:0,received:[]
    }})
  }
  return ordered
}

// Managers release only checked prerequisites and existing, unassigned project context.
export function handoff(job:Job,jobs:Job[],working:Files){
  const role=job.delegation!
  const context:Files={}
  role.received=role.dependencies.map(file=>{
    const parent=jobs.find(task=>task.file===file)
    const pass=parent?.attempts.at(-1)
    if(!parent||!pass||pass.error||working[file]!==pass.source)throw Error('Unchecked dependency: '+file)
    context[file]=pass.source
    return {file,attempt:parent.attempts.length}
  })
  context[job.file]=working[job.file]
  for(const [name,source] of Object.entries(working)){
    if(!jobs.some(task=>task.file===name))context[name]=source
  }
  return context
}

export function dispatch(worker:typeof propose,plan:Plan,job:Job,context:Files,feedback:string,signal:AbortSignal){
  const role=job.delegation!
  const markup=role.dependencies.filter(file=>file.endsWith('.html')).map(file=>context[file]).join(' ')
  const hints=managers[role.manager].summarize(markup)
  const brief=role.manager+' manager assigned you as '+role.specialist+'. '+role.brief+
    (hints?' Checked markup selectors: '+hints:'')
  const assignment={file:job.file,goal:job.goal,brief}
  return worker(plan,assignment,context,feedback,signal)
}
