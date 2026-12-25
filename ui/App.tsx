import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {AudioLines,ArrowUp,Mic,Volume2,VolumeX,ShieldCheck} from 'lucide-react'
import type {Bridge,State} from '../desktop/preload'
import {record} from './record'
import './app.css'

declare global {interface Window {jarvis:Bridge}}
const api=window.jarvis
function App(){
  const [chat,setChat]=useState<State>({draft:'',messages:[],muted:false})
  const [online,setOnline]=useState(false)
  const [phase,setPhase]=useState('Loading')
  const [error,setError]=useState('')
  const log=useRef<HTMLDivElement>(null)
  const input=useRef<HTMLTextAreaElement>(null)
  const recording=useRef<ReturnType<typeof record>|null>(null)
  const idle=!phase
  function refresh(){api.status().then(setOnline)}
  useEffect(()=>{
    api.speechError(()=>setError('Voice output failed. Check your Windows speech settings.'))
    api.load().then(value=>{setChat(value);setPhase('')}).catch(()=>setError('Unable to open chat history. Restart Jarvis.'))
    refresh()
    const timer=setInterval(refresh,15000)
    return ()=>clearInterval(timer)
  },[])
  useEffect(()=>{
    if(log.current)log.current.scrollTop=log.current.scrollHeight
    if(idle)input.current?.focus()
  },[chat.messages,phase])
  function draft(text:string){
    setChat(previous=>({...previous,draft:text}))
    api.save(text).catch(()=>setError('Draft could not be saved. Copy it before closing.'))
  }
  async function send(){
    if(!idle||!chat.draft.trim())return
    setPhase('Thinking')
    setError('')
    try{
      const messages=await api.ask(chat.draft)
      setChat(previous=>({...previous,messages,draft:''}))
      setOnline(true)
    }catch{
      refresh()
      setError('No reply. Check Ollama and qwen3.5:4b, then press Send to retry. Your draft is here.')
    }finally{setPhase('')}
  }
  function start(){
    if(!idle||recording.current)return
    setError('')
    setPhase('Opening microphone')
    const capture=record()
    recording.current=capture
    capture.then(()=>{
      if(recording.current===capture)setPhase('Listening')
    }).catch(()=>{
      recording.current=null
      setPhase('')
      setError('Microphone unavailable. Check Windows permissions or type below.')
    })
  }
  async function finish(){
    const capture=recording.current
    if(!capture)return
    recording.current=null
    setPhase('Transcribing')
    try{
      const pcm=(await capture)()
      const text=await api.dictate(pcm)
      draft([chat.draft,text].filter(Boolean).join(' ').slice(0,8000))
    }catch{
      setError('Could not transcribe. Check the microphone and voice setup, then hold longer or type.')
    }finally{setPhase('')}
  }
  useEffect(()=>{
    const down=(event:KeyboardEvent)=>{
      if(event.code==='F8'&&!event.repeat)start()
    }
    const up=(event:KeyboardEvent)=>{if(event.code==='F8')void finish()}
    const blur=()=>void finish()
    window.addEventListener('keydown',down)
    window.addEventListener('keyup',up)
    window.addEventListener('blur',blur)
    const limit=setTimeout(blur,60000)
    return ()=>{
      clearTimeout(limit)
      window.removeEventListener('keydown',down)
      window.removeEventListener('keyup',up)
      window.removeEventListener('blur',blur)
    }
  },[phase,chat.draft])
  return <main>
    <header><AudioLines size={26}/><b>Jarvis</b><span>Main chat</span>
      <button aria-label={chat.muted?'Unmute':'Mute'} onClick={async()=>{
        await api.mute(!chat.muted)
        setChat(previous=>({...previous,muted:!previous.muted}))
      }}>{chat.muted?<VolumeX/>:<Volume2/>}{chat.muted?'Muted':'Voice on'}</button>
    </header>
    <div className="history" ref={log} role="log">
      {!chat.messages.length&&<section>
        <div className="orb"><AudioLines size={62}/></div>
        <h1>How can I help?</h1>
        <p>Type a message or hold F8 to talk.</p>
      </section>}
      {chat.messages.map((item,i)=><article key={i} className={item.role}>
        <strong>{item.role==='user'?'You':'Jarvis'}</strong>
        <time>{new Date(item.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</time>
        <div>{item.content}</div>
      </article>)}
    </div>
    <footer>
      <div role="status">{error||phase}</div>
      <div className="composer">
        <textarea ref={input} aria-label="Message" placeholder="Message Jarvis…" maxLength={8000}
          value={chat.draft} readOnly={!idle} onChange={e=>draft(e.target.value)}
          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}}/>
        <button aria-label="Hold to talk" onPointerDown={e=>{
          if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId);start()}
        }} onLostPointerCapture={()=>void finish()} onKeyDown={e=>{
          if(e.key===' '&&!e.repeat)start()
        }} onKeyUp={e=>{if(e.key===' ')void finish()}}><Mic/></button>
        <button className="send" aria-label="Send" disabled={!idle||!chat.draft.trim()} onClick={send}><ArrowUp/></button>
      </div>
      <small><ShieldCheck size={16}/> Local processing <span>{online?'Qwen 3.5 · 4B':'Checking local model / offline'}</span></small>
    </footer>
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
