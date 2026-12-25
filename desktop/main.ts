import {app,BrowserWindow,ipcMain,session} from 'electron'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Chat} from '../core/store'
import {silence,speak,transcribe} from './voice'

const page=join(__dirname,'index.html')
const origin=pathToFileURL(page).href
const api='http://127.0.0.1:11434/api/'
const model='qwen3.5:4b'
let busy=false

function validate(text:unknown):asserts text is string {
  if(typeof text!=='string'||text.length>8000) throw Error('Invalid draft')
}

app.whenReady().then(()=>{
  const chat=new Chat(join(app.getPath('userData'),'chat.sqlite'))
  const win=new BrowserWindow({width:1080,height:760,minWidth:620,minHeight:520,
    backgroundColor:'#10151C',autoHideMenuBar:true,
    webPreferences:{preload:join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
  const contents=win.webContents
  contents.setWindowOpenHandler(()=>({action:'deny'}))
  contents.on('will-navigate',event=>event.preventDefault())
  session.defaultSession.setPermissionRequestHandler((sender,permission,callback,details)=>{
    callback(sender===contents && sender.getURL()===origin && permission==='media' &&
      "mediaTypes" in details && details.mediaTypes?.join() ==='audio')
  })
  session.defaultSession.setPermissionCheckHandler((sender,permission,_url,details)=>
    sender===contents && contents.getURL()===origin && permission==='media' && details.mediaType==='audio')
  function handle(name:string,action:(value:any)=>unknown){
    ipcMain.handle(name,(event,value)=>{
      if(event.senderFrame!==contents.mainFrame || event.senderFrame.url!==origin) throw Error('Invalid caller')
      return action(value)
    })
  }
  let scope=1
  function available(){
    if(busy) throw Error('Chat busy')
  }
  function mainOnly(){
    available()
    if(scope!==1)throw Error('Open Main chat to manage personal memory')
  }
  function open(id:number){
    available()
    const state=chat.load(id)
    silence()
    scope=id
    return state
  }
  handle('load',()=>chat.load(scope))
  handle('open',open)
  handle('create',name=>{available();return open(chat.create(name))})
  handle('projects',()=>chat.projects())
  handle('search',query=>chat.search(scope,query))
  handle('facts',()=>{mainOnly();return chat.facts()})
  handle('remember',({text,source})=>{
    mainOnly()
    chat.remember(text,source)
    return chat.facts()
  })
  handle('revise',({id,text})=>{
    mainOnly()
    chat.revise(id,text)
    return chat.facts()
  })
  handle('draft',text=>{validate(text); chat.save(scope,text)})
  handle('mute',value=>{
    if(typeof value!=='boolean') throw Error('Invalid mute')
    chat.mute(value)
    if(value) silence()
  })
  handle('status',async()=>{
    try {
      const response=await fetch(api+'tags',{signal:AbortSignal.timeout(3000),redirect:'error'})
      return (await response.json()).models.some((item:{name:string})=>item.name===model)
    } catch {return false}
  })
  handle('dictate',async pcm=>{
    silence()
    return transcribe(pcm)
  })
  handle('ask',async question=>{
    validate(question)
    if(!question.trim()||busy) throw Error('Unavailable')
    busy=true
    try{
      silence()
      chat.save(scope,question)
      const {messages,sources}=chat.forChat(scope,question)
      const response=await fetch(api+'chat',{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({model,think:false,stream:false,options:{num_ctx:4096,num_predict:512},
          messages:[{role:'system',content:'You are Jarvis, a local desktop assistant. Reply concisely in plain text. You can only chat. Never claim to have performed actions.'},
          ...messages,{role:'user',content:question}]})})
      if(!response.ok) throw Error('Ollama unavailable')
      const answer=(await response.json()).message?.content
      if(typeof answer!=='string'||!answer.trim()) throw Error('No answer')
      chat.complete(scope,question,answer,sources)
      const state=chat.load(scope)
      if(!state.muted&&!contents.isDestroyed()) speak(answer,()=>{
        if(!contents.isDestroyed()) contents.send('speech-error')
      })
      return state.messages
    } finally {busy=false}
  })
  win.loadFile(page)
})
app.on('window-all-closed',()=>app.quit())
app.on('before-quit',silence)
