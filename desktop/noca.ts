import {execFile} from 'node:child_process'
import {join} from 'node:path'
import {dialog,type BrowserWindow} from 'electron'
import {inspect,planInspection,type Inspection,type Report} from '../core/noca'
import {router,chatCompletion} from '../core/models'

function command(exe:'reg.exe'|'wsl.exe',args:string[],signal:AbortSignal){
  return new Promise<string>((resolve,reject)=>{
    const child=execFile(join(process.env.SystemRoot!,'System32',exe),args,{
      signal,windowsHide:true,encoding:'utf8',timeout:18000,maxBuffer:262144,shell:false
    },(error,out)=>error?reject(Error('Unavailable')):resolve(out))
    child.stdin?.end()
  })
}

export function nocaControl(win:BrowserWindow){
  let current:AbortController|undefined
  function stop(){current?.abort()}
  async function run(input:Inspection):Promise<Report>{
    if(current||!win.isVisible())throw Error('Open Main and finish the current check.')
    const plan=planInspection(input)
    const active=current=new AbortController()
    const signal=active.signal
    try{
      if(input.mode==='live'){
        const names=plan.map(p=>p.label).join(', ')
        const {response}=await dialog.showMessageBox(win,{type:'question',buttons:['Cancel','Allow once'],
          defaultId:0,cancelId:0,message:'Inspect NOCA Lite target '+input.target+'?',
          detail:'Ubuntu via WSL. Read only: '+names+'. NOCA records request metadata. '+
            (input.explain?'Local Ollama receives only counts and availability.':'No model will receive the results.')})
        if(signal.aborted||response!==1||!win.isVisible())throw Error('Cancelled')
        const installed=await command('reg.exe',['query','HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Lxss',
          '/s','/v','DistributionName'],signal).catch(()=>'')
        if(!/DistributionName\s+REG_SZ\s+Ubuntu[ \t]*\r?$/im.test(installed))
          return {source:'Setup required',findings:[],explanation:'Ubuntu on WSL is unavailable. No target contacted. Use Simulation or set up NOCA separately.'}
      }
      return await inspect(input,AbortSignal.any([signal,AbortSignal.timeout(75000)]),
        (args,s)=>command('wsl.exe',['--distribution','Ubuntu','--cd','~','--exec','/usr/local/bin/noca',...args],s),
        (summary,s)=>router.run('chat',model=>chatCompletion(model,{
          messages:[{role:'system',content:'Explain these observations in two short sentences. Computer means visible window count, browser means registered session count and terminal means working directory available. Do not infer readiness or claim changes.'},
            {role:'user',content:summary}],options:{num_ctx:4096,num_predict:100}},s),s))
    }catch{
      throw Error(signal.aborted?'Stopped':'NOCA check incomplete')
    }finally{current=undefined}
  }
  return {run,stop}
}
