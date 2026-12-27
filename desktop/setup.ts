import {voiceRuntime} from './runtime'
import {app,BrowserWindow,dialog,ipcMain,shell} from 'electron'
import {existsSync,statfsSync} from 'node:fs'
import {cpus,totalmem,freemem,release} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {chatCompletion} from '../core/models'
import {startup} from './presence'

const run=promisify(execFile)
const gib=2**30
const local=process.env.LOCALAPPDATA!
const programs=process.env.ProgramFiles!
const node=join(programs,'nodejs/node.exe')
const npm=join(programs,'nodejs/node_modules/npm/bin/npm-cli.js')
const cli=join(process.env.APPDATA!,'npm/node_modules/@opencode/cli/bin/opencode.exe')
const winget=join(local,'Microsoft/WindowsApps/winget.exe')
const api='http://127.0.0.1:11434/api/'
const models=[
  {name:'qwen3.5:2b',size:2,ram:6},
  {name:'qwen3.5:4b',size:4,ram:8},
  {name:'qwen2.5-coder:7b',size:5,ram:12}
]
const runtime='Microsoft.VCRedist.2015+.x64'
const websites=new Map([
  [runtime,'https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist'],
  ['Ollama.Ollama','https://ollama.com/download/windows'],
  ['Python.Python.3.13','https://www.python.org/downloads/windows/'],
  ['OpenJS.NodeJS','https://nodejs.org/en/download'],
  ['Google.Chrome','https://www.google.com/chrome/']
])
const tools=[
  ['Ollama','Ollama.Ollama','Local chat'],
  ['Python','Python.Python.3.13','Research, accounts and desktop'],
  ['Node.js','OpenJS.NodeJS','Development'],
  ['Chrome','Google.Chrome','Browser checks'],
  ['OpenCode','@opencode/cli@2.6.4','Coding agents'],
  ['Visual C++ x64',runtime,'Microphone and transcription']
]
async function version(file:string){
  try{
    const {stdout}=await run(file,['--version'],{windowsHide:true,timeout:5000})
    return Number(stdout.match(/\d+/)?.[0])||0
  }catch{return 0}
}
async function inventory(){
  try{
    const r=await fetch(api+'tags',{redirect:'error',signal:AbortSignal.timeout(3000)})
    const list=(await r.json()).models
    if(!r.ok||!Array.isArray(list))return
    return list.filter(m=>m?.digest&&m.size>0&&!m.remote_model&&!m.remote_host).map(m=>m.name)
  }catch{return}
}
function freeDisk(){
  const disk=statfsSync(local)
  return disk.bavail*disk.bsize/gib
}
async function scan(){
  const names=await inventory()
  const ram=totalmem()/gib
  const free=freeDisk()
  const gpu=await app.getGPUInfo('basic') as {gpuDevice?:{deviceString?:string}[]}
  const graphics=gpu.gpuDevice?.map(d=>d.deviceString).filter(Boolean).join(', ')||app.getGPUFeatureStatus().gpu_compositing
  const python=process.env.PATH?.split(';').map(dir=>join(dir,'python.exe'))
    .find(file=>!file.toLowerCase().includes('windowsapps')&&existsSync(file))
  const ready=[!!names,!!python&&await version(python)===3,await version(node)>=26&&existsSync(npm),
    [local,programs,process.env['ProgramFiles(x86)']].some(p=>p&&existsSync(join(p,'Google/Chrome/Application/chrome.exe'))),existsSync(cli),voiceRuntime()]
  const recommended=models.slice(0,2).reverse().find(m=>ram>=m.ram-.5&&(names?.includes(m.name)||free>=m.size+1))
  const hasWinget=existsSync(winget)&&await version(winget)>0
  const rows=tools.map(([name,id,use],i)=>{
    const installed=i===0&&existsSync(join(local,'Programs/Ollama/ollama.exe'))
    const allowed=i===4?ready[2]:hasWinget
    if(!ready[i]&&!installed&&!allowed&&websites.has(id)){
      return {name,id,action:'Official site',detail:use+' / No WinGet. Install manually, then refresh.'}
    }
    return {name,detail:use+' / '+(ready[i]?'Detected':installed?'Start Ollama and refresh':allowed?id:'Needs '+(i===4?'Node.js 26+':'WinGet')),
      action:ready[i]||installed||!allowed?'':'Install',id}
  })
  for(const m of models){
    const present=names?.includes(m.name)
    const status=present?'Installed':!names?'Start Ollama first':free<m.size+1?'Low storage':ram<m.ram-.5?'Low memory':'About '+m.size+' GB'
    rows.push({name:m.name,detail:status+(recommended===m?' / Recommended':''),id:m.name,action:status.startsWith('About')?'Download':''})
  }
  return {rows,micReady:ready[5],canTest:models.slice(0,2).some(m=>names?.includes(m.name)),hardware:
    'Windows '+release()+' / '+process.arch+' / '+cpus()[0].model+' / '+Math.round(ram)+' GB RAM / '+Math.floor(free)+' GB free on profile drive / Graphics: '+graphics}
}

let current:BrowserWindow|undefined
export async function guide(review=false){
  if(current){current.focus();throw Error('Setup already open')}
  const page=join(__dirname,'setup.html')
  const win=new BrowserWindow({width:800,height:780,minWidth:520,minHeight:420,backgroundColor:'#0c0c0b',
    autoHideMenuBar:true,webPreferences:{preload:join(__dirname,'guide.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
  current=win
  const contents=win.webContents
  contents.on('will-navigate',e=>e.preventDefault())
  contents.setWindowOpenHandler(()=>({action:'deny'}))
  let busy=false
  return new Promise<{voice:boolean,mic:boolean}>((resolve,reject)=>{
    function cleanup(){if(current===win){current=undefined;ipcMain.removeHandler('guide')}}
    win.once('closed',()=>{cleanup();reject(Error('Setup closed'))})
    ipcMain.handle('guide',async(event,id:unknown,options)=>{
      if(event.sender!==contents||event.senderFrame!==contents.mainFrame||contents.getURL().split('#')[0]!==pathToFileURL(page).href||busy||typeof id!=='string')throw Error('Unavailable')
      busy=true
      try{
        if(id==='finish'){
          if(!['voice','mic','login'].every(k=>typeof options?.[k]==='boolean'))throw Error('Choose preferences')
          if(!review&&options.mic&&!voiceRuntime())return {error:'Visual C++ x64 is missing. Refresh and continue with text.'}
          if(!review&&options.login){
            const login=startup(join(app.getPath('appData'),'Microsoft/Windows/Start Menu/Programs/Startup/MyJarvis.lnk'),process.execPath)
            if(!app.isPackaged||app.commandLine.hasSwitch('user-data-dir'))throw Error('Use the installed app')
            if(!login.enabled())login.toggle()
          }
          cleanup()
          resolve(options)
          setImmediate(()=>{if(!win.isDestroyed())win.destroy()})
          return
        }
        const state=await scan()
        if(id==='scan')return state
        if(id==='test'){
          const names=await inventory()
          const model=models.slice(0,2).reverse().find(m=>names?.includes(m.name)&&freemem()/gib>=m.size+2)
          if(!model)throw Error('Start Ollama, install a chat model and free memory')
          await chatCompletion(model.name,{messages:[{role:'user',content:'Reply with OK.'}],options:{num_predict:24}})
          return {...state,notice:'Local reply received from '+model.name}
        }
        const row=state.rows.find(r=>r.id===id&&r.action)
        if(!row)throw Error('Refresh available actions')
        const model=models.find(m=>m.name===id)
        const site=row.action==='Official site'?websites.get(id):undefined
        const detail=site?'Open '+site+' in your browser? Choose the Windows x64 installer. Return here and refresh after installation.':model?'Ollama will download about '+model.size+' GB. The model drive needs enough free space.':
          'Download and run '+id+' and dependencies via '+(id.startsWith('@')?'npm, including install scripts':'Windows Package Manager')+
          '. Size varies by release. The installer may request administrator access and modify PATH. Review the publisher and terms before continuing.'
        const choice=await dialog.showMessageBox(win,{message:row.action+' '+row.name+'?',detail,buttons:['Cancel','Continue'],defaultId:0,cancelId:0})
        if(choice.response!==1||win.isDestroyed())return state
        if(!(await scan()).rows.some(item=>item.id===id&&item.action===row.action)||win.isDestroyed())throw Error('State changed')
        if(site){
          await shell.openExternal(site)
          return {...state,notice:'After installing, restart the tool and refresh setup.'}
        }
        if(model){
          const r=await fetch(api+'pull',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({model:id,stream:false}),signal:AbortSignal.timeout(1800000)})
          if(!r.ok||(await r.json()).status!=='success')throw Error('Model download failed')
        }else{
          const npmInstall=id.startsWith('@')
          await run(npmInstall?node:winget,npmInstall?[npm,'install','--global',id]:
            ['install','--id',id,'--exact','--source','winget','--disable-interactivity'],
            {cwd:local,windowsHide:true,timeout:1200000,maxBuffer:4194304})
        }
        const next=await scan()
        const verified=next.rows.find(r=>r.id===id)?.detail.match(/Detected|Installed/)
        return {...next,notice:verified?row.name+' verified.':'Start the tool or restart Jarvis, then refresh to verify '+row.name+'.'}
      }catch{
        return {error:id==='test'?'No local reply. Check Ollama and free memory, then retry.':id==='finish'?'Check the Startup shortcut or leave startup unchecked.':
          'Could not complete this step. Check WinGet, package terms, disk space and connectivity. Refresh or retry after restarting.'}
      }finally{busy=false}
    })
    win.loadFile(page,{hash:review?'review':''}).catch(()=>win.destroy())
  })
}
