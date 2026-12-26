import {Routines} from './Routines'
import {Desktop} from './Desktop'
import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {AudioLines,ArrowUp,Mic,Volume2,VolumeX,ShieldCheck} from 'lucide-react'
import type {Bridge,State,Project} from '../desktop/preload'
import {Library} from './Library'
import {Planner} from './Planner'
import {Connections} from './Connections'
import {Storage} from './Storage'
import {Skills} from './Skills'
import {Activity} from './Activity'
import {record} from './record'
import './app.css'

declare global {interface Window {jarvis:Bridge}}
const api=window.jarvis
function App(){
  const [chat,setChat]=useState<State>({scope:1,draft:'',messages:[],muted:false})
  const [projects,setProjects]=useState<Project[]>([])
  const [target,setTarget]=useState<number>()
  const [online,setOnline]=useState('')
  const [routing,setRouting]=useState('')
  const benchmarks=useRef<HTMLDialogElement>(null)
  const [results,setResults]=useState<string[]>([])
  const [testing,setTesting]=useState(false)
  const [awake,setAwake]=useState(true)
  const [floating,setFloating]=useState(false)
  async function benchmark(compare=false){
    setTesting(true)
    try{setResults(await api.benchmark(compare))}
    catch{setResults(['Start Ollama and try again.'])}
    finally{setTesting(false);refresh()}
  }
  const [phase,setPhase]=useState('Loading')
  const [error,setError]=useState('')
  const log=useRef<HTMLDivElement>(null)
  const input=useRef<HTMLTextAreaElement>(null)
  const recording=useRef<ReturnType<typeof record>|null>(null)
  const idle=!phase
  const [pending,setPending]=useState('')
  const [live,setLive]=useState('')
  const [speaking,setSpeaking]=useState(false)
  const thinking=phase==='Thinking'&&!pending.startsWith('/')
  const interrupted=useRef(false)
  function refresh(){if(!document.hidden)api.status().then(setOnline)}
  async function change(request:Promise<State>,source?:number){
    setPhase('Loading')
    setError('')
    try{
      const state=await request
      setChat(state)
      setTarget(source)
      setProjects(await api.projects())
    }catch{setError('Unable to open chat. Check the project name or restart Jarvis.')}
    finally{setPhase('')}
  }
  function navigate(id:number,source?:number){
    void change(api.open(id),source)
  }
  const library={scope:chat.scope,projects,disabled:!idle,navigate,
    create:(name:string)=>void change(api.create(name)),reload:()=>void change(api.load())}
  useEffect(()=>{
    api.progress(setLive)
    api.speaking(setSpeaking)
    api.speechError(()=>setError('Voice output failed. Check your Windows speech settings.'))
    void change(api.load())
    api.floating((value,visible)=>{
      setAwake(visible)
      setFloating(value)
      if(visible&&!document.querySelector('dialog[open]'))input.current?.focus()
    })
  },[])
  useEffect(()=>{
    if(!awake)return
    refresh()
    const timer=setInterval(refresh,15000)
    return ()=>clearInterval(timer)
  },[awake])
  useEffect(()=>{
    if(target)document.getElementById('msg-'+target)?.scrollIntoView({block:'center'})
    else if(log.current)log.current.scrollTop=log.current.scrollHeight
    if(idle||thinking)input.current?.focus()
  },[chat.messages,phase,target,live])
  function draft(text:string){
    setChat(previous=>({...previous,draft:text}))
    api.save(text).catch(()=>setError('Draft could not be saved. Copy it before closing.'))
  }
  async function send(){
    if(!idle||!chat.draft.trim())return
    interrupted.current=false
    setPending(chat.draft)
    setLive('')
    setChat(previous=>({...previous,draft:''}))
    setPhase('Thinking')
    setTarget(undefined)
    setError('')
    try{
      const messages=await api.ask(chat.draft)
      if(!messages){
        if(!interrupted.current)setChat(previous=>({...previous,draft:previous.draft||chat.draft}))
        return
      }
      setChat(previous=>({...previous,messages}))
      setProjects(await api.projects())
      refresh()
    }catch{
      refresh()
      setChat(previous=>({...previous,draft:previous.draft||chat.draft}))
      setError(chat.draft.startsWith('/')?'Skill unavailable or cancelled. Check Skills, enter /name followed by a message and verify Ollama.':'No reply. Check Ollama, installed models and free memory, then press Send to retry.')
    }finally{
      setPending('')
      if(!interrupted.current)setPhase('')
    }
  }
  function start(){
    if((!idle&&!thinking)||recording.current||document.querySelector('dialog[open]'))return
    if(thinking){
      interrupted.current=true
      draft(chat.draft)
    }
    void api.stop()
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
  return <main data-awake={awake} className={floating?'floating':''}>
    <header><AudioLines size={26}/><b>{floating&&chat.scope!==1?projects.find(p=>p.id===chat.scope)?.name:'Jarvis'}</b>
      <div className="workspace"><Library {...library}/>
      <Planner disabled={!idle} name={chat.scope===1?'':projects.find(p=>p.id===chat.scope)?.name??''} navigate={navigate}/>
      {chat.scope!==1&&<Activity awake={awake} key={chat.scope} project={chat.scope}/>}</div>
      {floating&&<button onClick={()=>api.display('full')}>Full app</button>}
      <button aria-label={chat.muted?'Unmute':'Mute'} onClick={async()=>{
        const muted=!chat.muted
        await api.mute(muted)
        setChat(previous=>({...previous,muted}))
      }}>{chat.muted?<VolumeX/>:<Volume2/>}{chat.muted?'Muted':'Voice on'}</button>
      {floating&&<button onClick={()=>api.display('hide')}>Hide</button>}
    </header>
    <div className="history" ref={log} role="log">
      {!chat.messages.length&&!pending&&<section>
        <div className="orb"><AudioLines size={62}/></div>
        <h1>How can I help?</h1>
        <p>Type a message or hold F8 to talk.</p>
      </section>}
      {chat.messages.map(item=><article id={'msg-'+item.id} key={item.id} className={item.role+(target===item.id?' selected':'')}>
        <strong>{item.role==='user'?'You':'Jarvis'}</strong>
        <time>{new Date(item.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</time>
        <div>{item.content}</div>
        {item.archived===1?<small>Excluded from search and recall</small>:
          chat.scope===1&&item.role==='user'&&<Library {...library} selection={{id:item.id,text:item.content}}/>}
        {item.sources?.map(source=><button key={source.id} disabled={!idle} className="source"
          onClick={()=>navigate(source.scope,source.id)}>Source · {source.name} #{source.id}</button>)}
      </article>)}
      {pending&&<><article className="user"><strong>You</strong><div>{pending}</div></article>
        {live&&<article className="stream"><strong>Jarvis</strong><div>{live}</div></article>}</>}
    </div>
    <footer>
      <div role="status">{error||phase}</div>
      <div className="composer" aria-busy={!idle}>
        <textarea ref={input} aria-label="Message" placeholder="Message Jarvis…" maxLength={8000}
          value={chat.draft} readOnly={!idle&&!thinking} onChange={e=>draft(e.target.value)}
          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}}/>
        <button aria-label="Hold to talk" onPointerDown={e=>{
          if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId);start()}
        }} onLostPointerCapture={()=>void finish()} onKeyDown={e=>{
          if(e.key===' '&&!e.repeat)start()
        }} onKeyUp={e=>{if(e.key===' ')void finish()}}><Mic/></button>
        {(thinking||speaking)&&<button onClick={()=>void api.stop()}>Stop</button>}
        <button className="send"  aria-label="Send" disabled={!idle||!chat.draft.trim()} onClick={send}><ArrowUp/></button>
      </div>
      <small><ShieldCheck size={16}/> Local AI <span>{online||'No available model'}</span>
        {chat.scope===1&&<Routines disabled={!idle}/>}
        {chat.scope===1&&<Desktop disabled={!idle}/>}
        {chat.scope===1&&<Connections awake={awake} disabled={!idle}/>}
        {chat.scope===1&&<Storage disabled={!idle} reload={library.reload}/>}
        <button disabled={!idle} onClick={()=>{draft(('Research: '+chat.draft).slice(0,8000));input.current?.focus()}}>Research</button>
        <Skills key={chat.scope} scope={chat.scope} idle={idle}/>
        <button onClick={()=>api.display('float')}>Float</button>
        <button onClick={async()=>{setRouting(await api.routing());benchmarks.current?.showModal()}}>Models</button>
      </small>
      <dialog ref={benchmarks} aria-label="Local models">
        <div className="dialogTitle"><h2>Local models</h2><button onClick={()=>benchmarks.current?.close()}>Close</button></div>
        <p>Jarvis prefers 2B for greetings, 4B for conversation and research, Coder 7B for code and 30B for advanced planning when memory permits.</p>
        {routing&&<p>Last task · {routing}</p>}
        <p>Compare installed models using short chat, planning and coding exercises. Results guide future requests on this PC.</p>
        <button disabled={testing} onClick={()=>benchmark()}>{testing?'Testing models…':'Run benchmarks'}</button>
        <p>Compare chat speed with one warm-up and three timed answers to the same simple question per model. This comparison leaves routing unchanged.</p>
        <button disabled={testing} onClick={()=>benchmark(true)}>Compare 2B and 4B</button>
        {results.map(line=><p key={line}>{line}</p>)}
      </dialog>
    </footer>
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
