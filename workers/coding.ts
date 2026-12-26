import {execFile} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {promisify} from 'node:util'
import type {Plan} from '../core/plans'
import {router,chatCompletion} from '../core/models'

const execute=promisify(execFile)
export const targets=['index.html','styles.css','app.js','server.mjs']
export type Assignment={file:string,goal:string}
export type Files=Record<string,string|null>

export async function assign(plan:Plan,signal:AbortSignal):Promise<Assignment[]>{
  const item={type:'object',properties:{file:{type:'string',enum:targets},goal:{type:'string'}},required:['file','goal']}
  return router.run('plan',async model=>{
    const text=await chatCompletion(model,{options:{temperature:0,num_predict:512,num_ctx:4096},
      format:{type:'array',items:item,maxItems:4},
      messages:[{role:'system',content:'Plan the approved local web app. Assign each necessary file once. Use index.html for markup, styles.css for styles, app.js for browser logic and server.mjs for Node HTTP and SQLite only if required. Specify matching selectors, fields and routes. Keep goals under 70 words. Return an empty list for unsupported projects or required access outside these files.'},
        {role:'user',content:JSON.stringify(plan.blueprint).slice(0,8500)}]},
      AbortSignal.any([signal,AbortSignal.timeout(180000)]))
    return JSON.parse(text)
  },signal)
}

export async function propose(plan:Plan,task:Assignment,files:Files,previous:string,signal:AbortSignal){
  return router.run('code',model=>runCoder(model,plan,task,files,previous,signal),signal)
}

async function runCoder(model:string,plan:Plan,task:Assignment,files:Files,previous:string,signal:AbortSignal){
  const dir=mkdtempSync(join(tmpdir(),'jarvis-opencode-'))
  const executable=join(process.env.APPDATA!,'npm/node_modules/@opencode/cli/bin/opencode.exe')
  const config={enabled_providers:['ollama'],permission:'deny',provider:{ollama:{
    npm:'@ai-sdk/openai-compatible',options:{baseURL:'http://127.0.0.1:11434/v1'},
    models:{[model]:{name:'Local coder',limit:{context:8192,output:2400}}}}}}
  const env:NodeJS.ProcessEnv={}
  for(const key of ['SystemRoot','PATH','TEMP','TMP','LOCALAPPDATA','APPDATA','USERPROFILE','ComSpec'])
    env[key]=process.env[key]
  for(const category of ['DATA','CACHE','CONFIG','STATE'])env['XDG_'+category+'_HOME']=join(dir,category)
  Object.assign(env,{OPENCODE_DISABLE_AUTOUPDATE:'1',OPENCODE_DISABLE_MODELS_FETCH:'1',
    OPENCODE_DISABLE_PROJECT_CONFIG:'1',OPENCODE_CONFIG_CONTENT:JSON.stringify(config)})
  const prompt=[
    'Return ONLY the complete source of '+task.file+'. No Markdown, tools or explanation. Use local resources only. Keep it compact.',
    'Task: '+task.goal,
    'Plan: '+JSON.stringify(plan.blueprint).slice(0,3500),
    'Related files: '+Object.entries(files).filter(([name])=>name!==task.file).map(([name,value])=>name+' '+value?.slice(0,750)).join('\n'),
    'Existing source: '+(files[task.file]??'').slice(0,6000),
    previous
  ].join('\n')
  try{
    const result=execute(executable,['run','--standalone','-m','ollama/'+model,'--format','json',prompt],
      {cwd:dir,env,windowsHide:true,timeout:300000,signal,maxBuffer:2000000})
    result.child.stdin?.end()
    const {stdout}=await result
    const events=stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line))
    if(events.some(e=>e.type==='tool_use'||e.type==='error')||events.at(-1)?.part?.reason!=='stop')
      throw Error('Incomplete proposal')
    const source=events.filter(e=>e.type==='text').map(e=>e.part.text).join('').trim()
      .replace(/^\x60{3}[^\n]*\n/,'').replace(/\x60{3}\s*$/,'').trim()
    if(!source)throw Error('Empty proposal')
    return source
  }catch{
    throw Error('OpenCode could not finish. Check the local model and OpenCode installation, then resume.')
  }finally{
    rmSync(dir,{recursive:true,force:true,maxRetries:3})
  }
}
