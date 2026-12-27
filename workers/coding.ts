import {providerFor} from '../core/colibri'
import {execFile} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {promisify} from 'node:util'
import type {Plan} from '../core/plans'
import {router,chatCompletion} from '../core/models'

const execute=promisify(execFile)
export function supported(file:string){
  return typeof file==='string' && (file==='package.json' ||
    /^(?:[a-zA-Z][\w-]{0,31}\/){0,3}[a-zA-Z][\w-]{0,47}\.(?:html|css|m?js)$/.test(file)
    && !/(^|\/)(con|prn|aux|nul|com\d|lpt\d|vendor|node_modules|dist|build)[./]/i.test(file))
}
export type Assignment={file:string,goal:string,dependsOn?:string[],brief?:string}
export type Files=Record<string,string|null>

export async function assign(plan:Plan,signal:AbortSignal,existing:Files={}):Promise<Assignment[]>{
  const requested=plan.blueprint.scope.split(/\r?\n/).filter(line=>line.startsWith('@file '))
  if(requested.length)return requested.map(line=>{
    const [file,dependencies]=line.slice(6).trim().split(/\s+after\s+/)
    return {file,dependsOn:dependencies?.split(',').map(name=>name.trim()),goal:plan.blueprint.goal.slice(0,1500)}
  })
  const item={type:'object',properties:{file:{type:'string',maxLength:150},goal:{type:'string'},dependsOn:{type:'array',maxItems:7,items:{type:'string'}}},required:['file','goal']}
  return router.run('deep',async model=>{
    const text=await chatCompletion(model,{options:{temperature:0,num_predict:900,num_ctx:4096},
      format:{type:'array',items:item,maxItems:8},
      messages:[{role:'system',content:'Assign only necessary changes to this static web project, one task per complete file. Reuse existing paths. Allowed: HTML, CSS, browser JS or MJS with simple relative filenames and subfolders. Optional package.json only for lodash 4.18.1 served as vendor/lodash.min.js. Browser JavaScript including inline script tags is allowed. No package scripts, shell or system actions. Specify matching paths and selectors. Use dependsOn for prerequisite filenames from this assignment list only. No cycles. Keep goals under 50 words. Return [] for unsupported tasks.'},
        {role:'user',content:JSON.stringify(Object.keys(existing))+' '+JSON.stringify(plan.blueprint).slice(0,6500)}]},
      AbortSignal.any([signal,AbortSignal.timeout(180000)]))
    return JSON.parse(text)
  },signal)
}

export async function propose(plan:Plan,task:Assignment,files:Files,previous:string,signal:AbortSignal){
  return router.run('code',model=>runCoder(model,plan,task,files,previous,signal),signal,!!previous||!!task.dependsOn?.length||task.goal.length>800)
}

async function runCoder(model:string,plan:Plan,task:Assignment,files:Files,previous:string,signal:AbortSignal){
  const dir=mkdtempSync(join(tmpdir(),'jarvis-opencode-'))
  const executable=join(process.env.APPDATA!,'npm/node_modules/@opencode/cli/bin/opencode.exe')
  const {provider,baseURL,id}=providerFor(model)
  const config={enabled_providers:[provider],permission:'deny',provider:{[provider]:{
    npm:'@ai-sdk/openai-compatible',options:{baseURL},
    models:{[id]:{name:'Local coder',limit:{context:8192,output:2400}}}}}}
  const env:NodeJS.ProcessEnv={}
  for(const key of ['SystemRoot','PATH','TEMP','TMP','LOCALAPPDATA','APPDATA','USERPROFILE','ComSpec'])
    env[key]=process.env[key]
  for(const category of ['DATA','CACHE','CONFIG','STATE'])env['XDG_'+category+'_HOME']=join(dir,category)
  Object.assign(env,{OPENCODE_DISABLE_AUTOUPDATE:'1',OPENCODE_DISABLE_MODELS_FETCH:'1',
    OPENCODE_DISABLE_PROJECT_CONFIG:'1',OPENCODE_CONFIG_CONTENT:JSON.stringify(config)})
  const prompt=[
    'Return ONLY the complete source of '+task.file+'. No Markdown, tools or explanation. Use local resources only. Keep it compact.',
    task.brief??'',
    task.file.endsWith('.html')?
      'Write readable HTML. Keep controls in static markup. Place any inline script at the end of body after its elements. Use textContent for user data, never innerHTML. Convert numeric input values before validation.':'',
    'Task: '+task.goal,
    'Plan: '+JSON.stringify(plan.blueprint).slice(0,3500),
    'Related files: '+Object.entries(files).filter(([name])=>name!==task.file).map(([name,value])=>name+' '+value?.slice(0,750)).join('\n').slice(0,4500),
    'Existing source: '+(files[task.file]??'').slice(0,6000),
    previous,
    'Output only '+task.file+'. Other files are handled separately. Do not include their contents.'
  ].join('\n')
  try{
    const result=execute(executable,['run','--standalone','--title','Jarvis file proposal','-m',provider+'/'+id,'--format','json',prompt],
      {cwd:dir,env,windowsHide:true,timeout:300000,signal,maxBuffer:2000000})
    result.child.stdin?.end()
    const {stdout}=await result
    const events=stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line))
    if(events.some(e=>e.type==='tool_use'||e.type==='error')||events.at(-1)?.part?.reason!=='stop')
      throw Error('Incomplete proposal')
    const reply=events.filter(e=>e.type==='text').map(e=>e.part.text).join('').trim()
    const language=task.file.endsWith('.js')||task.file.endsWith('.mjs')?['js','javascript','mjs']:[task.file.split('.').pop()]
    const blocks=[...reply.matchAll(/^\x60{3}(\w*)\s*\n([\s\S]*?)^\x60{3}\s*$/gm)]
    const matching=blocks.filter(block=>language.includes(block[1].toLowerCase()))
    const source=matching.length===1?matching[0][2].trim():
      blocks.length===1&&!blocks[0][1]?blocks[0][2].trim():reply
    if(!source)throw Error('Empty proposal')
    return source
  }catch{
    throw Error('OpenCode could not finish. Check the local model and OpenCode installation, then resume.')
  }finally{
    rmSync(dir,{recursive:true,force:true,maxRetries:3})
  }
}
