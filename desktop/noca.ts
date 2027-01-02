import {execFile} from 'node:child_process'
import {join} from 'node:path'
import {dialog,type BrowserWindow} from 'electron'
import {inspect,planInspection,type Inspection,type Report} from '../core/noca'
import {router,chatCompletion} from '../core/models'
import {runBoard,type BoardTask} from '../core/nocaTask'
import {boardInstructions,proposeBoard} from '../core/nocaPlan'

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
  async function plan(text:string){
    if(current||!win.isVisible()||win.isMinimized())throw Error('Open Main chat')
    const active=current=new AbortController()
    const signal=AbortSignal.any([active.signal,AbortSignal.timeout(60000)])
    try{
      const proposal=await proposeBoard(text,prompt=>router.run('chat',model=>chatCompletion(model,{
        messages:[{role:'system',content:boardInstructions},{role:'user',content:prompt}],
        format:'json',options:{temperature:0,num_ctx:4096,num_predict:128}
      },signal),signal))
      signal.throwIfAborted()
      return proposal
    }catch{throw Error('No verified plan')}
    finally{current=undefined}
  }
  async function run(input:Inspection|BoardTask):Promise<Report>{
    if(current||!win.isVisible())throw Error('Open Main and finish the current check.')
    const active=current=new AbortController()
    const signal=active.signal
    try{
      let approvedBoard=false
      const send=(args:string[],s:AbortSignal)=>{
        if(win.isDestroyed()||!(win.isMinimized()?approvedBoard:win.isVisible()))throw Error('Window hidden')
        return command('wsl.exe',['--distribution','Ubuntu','--user','jarvis','--cd','~','--exec','/usr/local/bin/noca',...args],s)
      }
      if(input.mode==='board'){
        return await runBoard(input,signal,send,async detail=>{
          const choice=await dialog.showMessageBox(win,{type:'question',buttons:['Cancel','Allow task once'],
            defaultId:0,cancelId:0,message:'Change the local board on jarvis-lite?',
            detail:detail+'\n\nGuest: jarvis-lab. Continues when minimized. Use Stop NOCA in the tray to cancel. The guest saves edits locally. NOCA may retain task data. Stop does not undo edits.'})
          approvedBoard=choice.response===1&&!signal.aborted
          return approvedBoard
        })
      }
      const plan=planInspection(input)
      if(input.mode==='live'){
        const names=plan.map(p=>p.label).join(', ')
        const {response}=await dialog.showMessageBox(win,{type:'question',buttons:['Cancel','Allow once'],
          defaultId:0,cancelId:0,message:'Inspect NOCA Lite target '+input.target+'?',
          detail:'Ubuntu via WSL as jarvis. Read only: '+names+'. NOCA records request metadata. '+
            (input.explain?'Local Ollama receives only counts and availability.':'No model will receive the results.')})
        if(signal.aborted||response!==1||!win.isVisible())throw Error('Cancelled')
        const installed=await command('reg.exe',['query','HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Lxss',
          '/s','/v','DistributionName'],signal).catch(()=>'')
        if(!/DistributionName\s+REG_SZ\s+Ubuntu[ \t]*\r?$/im.test(installed))
          return {source:'Setup required',findings:[],explanation:'Ubuntu on WSL is unavailable. No target contacted. Use Simulation or set up NOCA separately.'}
      }
      return await inspect(input,AbortSignal.any([signal,AbortSignal.timeout(75000)]),
        send,
        (summary,s)=>router.run('chat',model=>chatCompletion(model,{
          messages:[{role:'system',content:'Choose the most natural wording for these observations. Computer counts visible windows, browser counts registered sessions, terminal only indicates a reported working directory. A uses "has" for counts and points to the directory listed above. B uses "shows" for counts and says the workspace reported its working directory. Ignore absent checks. Reply with exactly A or B.'},
            {role:'user',content:summary}],options:{num_ctx:4096,num_predict:8}},s),s))
    }catch{
      throw Error(signal.aborted?'Stopped':'NOCA check incomplete')
    }finally{current=undefined}
  }
  return {run,stop,plan}
}
