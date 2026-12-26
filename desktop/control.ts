import {BrowserWindow,dialog,globalShortcut} from 'electron'
import {execFile} from 'node:child_process'
import {join} from 'node:path'

type Item={title:string,hwnd:number,pid:number,thread:number,bounds:number[]}
type Mode='Observe'|'Assist'|'Autonomous'
type Stage='Idle'|'Reading'|'Review'|'Confirming'|'Running'|'Paused'|'Done'|'Stopped'
export type DesktopState={stage:Stage,mode:Mode,titles:string[],steps:string[],completed:number,note:string}
export type DesktopAction={action:'scan'|'approve'|'pause'|'resume'|'stop'|'take'|'close'}|
  {action:'plan',mode:Mode,left:number,right:number}

function windows<T>(request:object,signal:AbortSignal){
  return new Promise<T>((resolve,reject)=>{
    const worker=execFile('python.exe',['-I','-B',join(__dirname,'../workers/windows.py')],
      {windowsHide:true,signal,timeout:5000,encoding:'utf8'},(error,out)=>{
        if(error)return reject(error)
        try{resolve(JSON.parse(out))}catch{reject(Error('Invalid window data'))}
      })
    worker.stdin!.on('error',()=>{})
    worker.stdin!.end(JSON.stringify(request))
  })
}

export function desktopControl(win:BrowserWindow){
  const key='Control+Alt+Shift+J'
  let registered=false
  let items:Item[]=[]
  let queue:{item:Item,side:string}[]=[]
  let controller=new AbortController()
  let timer:ReturnType<typeof setTimeout>|undefined
  const state:DesktopState={stage:'Idle',mode:'Observe',titles:[],steps:[],completed:0,note:''}
  function update(stage:Stage,note=''){
    Object.assign(state,{stage,note})
    if(!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('desktop-state',state)
  }
  function clear(){
    clearTimeout(timer)
    controller.abort()
    controller=new AbortController()
    if(registered)globalShortcut.unregister(key)
    registered=false
  }
  function end(note:string){
    clear()
    items=[]
    queue=[]
    state.titles=[]
    state.steps=[]
    state.mode='Observe'
    update('Stopped',note)
  }
  const stop=()=>end('Stopped. Check the current layout before starting again.')
  const close=()=>{clear();items=[];queue=[];Object.assign(state,{stage:'Idle',mode:'Observe',titles:[],steps:[],completed:0,note:''})}
  win.webContents.on('render-process-gone',close)
  win.webContents.on('did-start-loading',close)
  win.on('closed',close)

  function schedule(){
    const signal=controller.signal
    update('Running','Ctrl + Alt + Shift + J stops desktop work.')
    timer=setTimeout(async()=>{
      if(signal.aborted)return
      try{
        const ok=await windows<boolean>(queue[state.completed],signal)
        if(signal.aborted)return
        if(!ok)throw Error()
        state.completed++
        if(state.completed===queue.length){
          clear()
          update('Done','Layout verified.')
        }else if(state.mode==='Assist'){
          clear()
          update('Review','Approve the next window separately.')
        }else schedule()
      }catch{if(!signal.aborted)end('Window changed or could not be resized. Review the layout and scan again.')}
    },1500)
  }

  async function act(request:DesktopAction){
    const {action}=request
    if(action==='close')return close()
    if(action==='stop')return stop()
    if(action==='take')return end('You have control. Remaining moves cancelled.')
    if(action==='pause'&&state.stage==='Running'){
      clearTimeout(timer)
      controller.abort()
      controller=new AbortController()
      return update('Paused','Resume will check the window again.')
    }
    if(action==='resume'&&state.stage==='Paused')return schedule()
    if(action==='scan'&&!['Running','Paused','Confirming','Reading'].includes(state.stage)){
      close()
      update('Reading')
      const signal=controller.signal
      try{
        const list=await windows<Item[]>({exclude:win.getNativeWindowHandle().readUInt32LE()},signal)
        if(signal.aborted)return
        items=list
        state.titles=items.map(i=>i.title)
        update('Idle',items.length?'Select one or two windows.':'No eligible windows. Restore a resizable window first.')
      }catch{if(!signal.aborted)end('Could not read windows. Check Python for Windows.')}
      return
    }
    if(action==='plan'&&['Idle','Review','Done'].includes(state.stage)){
      const {mode,left,right}=request
      if(!['Observe','Assist','Autonomous'].includes(mode)||left===right||
        ![left,right].every(i=>Number.isInteger(i)&&i>=-1&&i<items.length))return
      queue=[left,right].flatMap((i,n)=>i<0?[]:[{item:items[i],side:n?'right':'left'}])
      state.steps=queue.map(({item,side})=>side+' half — '+item.title)
      state.mode=mode
      state.completed=0
      update('Review',mode==='Observe'?'Preview only. No window will move.':'')
      return
    }
    if(!queue.length||action!=='approve'||state.stage!=='Review'||state.mode==='Observe')return
    const signal=controller.signal
    const steps=state.steps.slice(state.completed,state.mode==='Assist'?state.completed+1:undefined)
    update('Confirming')
    try{
      const {response}=await dialog.showMessageBox(win,{type:'question',buttons:['Cancel','Allow moves'],
        defaultId:0,cancelId:0,message:'Allow Jarvis to rearrange these windows on your primary display?',
        detail:steps.join('\n')+'\n\nStop with Ctrl + Alt + Shift + J. Completed moves stay in place.'})
      if(signal.aborted)return
      if(response!==1)return update('Review','Cancelled. No additional moves approved.')
      registered=globalShortcut.register(key,stop)
      if(!registered)return end('Emergency shortcut unavailable. No moves started.')
      schedule()
    }catch{if(!signal.aborted)stop()}
  }
  return {act,close}
}
