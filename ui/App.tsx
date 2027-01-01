import {Personalize} from './Personalize'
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
import {followMs,type MicMode} from '../core/voice'
import {listen,record} from './record'
import './app.css'

declare global {interface Window {jarvis:Bridge}}
const api=window.jarvis
function App(){
  const [chat,setChat]=useState<State>({scope:1,draft:'',messages:[],muted:false})
  const [projects,setProjects]=useState<Project[]>([])
  const [target,setTarget]=useState<number>()
  const [online,setOnline]=useState('')
  const [timing,setTiming]=useState('')
  const [routing,setRouting]=useState('')
  const benchmarks=useRef<HTMLDialogElement>(null)
  const [results,setResults]=useState<string[]>([])
  const [testing,setTesting]=useState(false)
  const [awake,setAwake]=useState(true)
  const [floating,setFloating]=useState(false)
  const [engine,setEngine]=useState({message:'Colibri off',ready:false,enabled:false})
  async function colibri(action:string){
    setTesting(true)
    try{setEngine(await api.colibri(action))}
    catch{setEngine({message:'Manage Colibri in Main chat.',ready:false,enabled:false})}
    finally{setTesting(false)}
  }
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
  const wave=useRef<SVGSVGElement>(null)
  function meter(peak:number){
    wave.current?.style.setProperty('--level',String(.2+Math.min(.8,peak*5)))
  }
  const recording=useRef<ReturnType<typeof record>|null>(null)
  const idle=!phase
  const [pending,setPending]=useState('')
  const [live,setLive]=useState('')
  const [speaking,setSpeaking]=useState(false)
  const thinking=phase==='Thinking'&&!pending.startsWith('/')
  const interrupted=useRef(false)
  const settings=useRef<HTMLDialogElement>(null)
  const [mic,setMic]=useState<MicMode>('off')
  const [following,setFollowing]=useState(false)
  const followDeadline=useRef(0)
  const [listening,setListening]=useState(false)
  const [decoding,setDecoding]=useState(false)
  const generation=useRef(0)
  function modeChanged(mode:MicMode){
    generation.current++
    setMic(mode)
    setFollowing(false)
    setDecoding(false)
    const capture=recording.current
    recording.current=null
    if(capture)void capture.then(stop=>stop()).catch(()=>{})
    setPhase(old=>['Opening microphone','Listening','Transcribing'].includes(old)?'':old)
  }
  async function chooseMic(mode:MicMode){
    try{
      setError('')
      await api.microphone(mode)
      settings.current?.close()
    }catch(e){
      settings.current?.close()
      setError(String(e).includes('Visual C++')?'Microphone unavailable. Open Check setup and models in the tray to install Visual C++ x64.':'Could not change microphone access.')
    }
  }
  function refresh(){if(!document.hidden)api.status().then(setOnline)}
  async function change(request:Promise<State>,source?:number){
    setFollowing(false)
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
    void change(id===1&&source!==undefined?api.source(source):api.open(id),source)
  }
  const library={scope:chat.scope,projects,disabled:!idle,navigate,
    thread:chat.thread,threads:chat.threads,selectThread:(id:number|null)=>void change(api.thread(id)),
    create:(name:string)=>void change(api.create(name)),reload:()=>void change(api.load())}
  useEffect(()=>{
    api.micMode(modeChanged)
    void api.microphone().then(setMic)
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
    setFollowing(false)
    setChat(previous=>({...previous,draft:text}))
    api.save(text).catch(()=>setError('Draft could not be saved. Copy it before closing.'))
  }
  async function send(spoken?:string){
    const question=spoken??chat.draft
    if(!idle||!question.trim())return
    setFollowing(false)
    interrupted.current=false
    setPending(question)
    setLive('')
    setChat(previous=>({...previous,draft:''}))
    setPhase('Thinking')
    setTarget(undefined)
    setError('')
    try{
      const messages=await api.ask(question,!!spoken)
      if(!messages){
        if(!interrupted.current)setChat(previous=>({...previous,draft:previous.draft||chat.draft}))
        return
      }
      if(spoken&&!interrupted.current)setFollowing(mic==='wake')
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
    if(mic==='off'||(!idle&&!thinking)||recording.current||document.querySelector('dialog[open]'))return
    setFollowing(false)
    if(thinking){
      interrupted.current=true
      draft(chat.draft)
    }
    if(thinking||speaking)void api.stop()
    setError('')
    setPhase('Opening microphone')
    const capture=record(meter)
    recording.current=capture
    capture.then(()=>{
      if(recording.current===capture)setPhase('Listening')
    }).catch(()=>{
      if(recording.current!==capture)return
      recording.current=null
      setPhase('')
      setError('Microphone unavailable. Check Windows permissions or type below.')
    })
  }
  async function finish(){
    const capture=recording.current
    if(!capture)return
    recording.current=null
    const version=generation.current
    setPhase('Transcribing')
    try{
      const pcm=(await capture)()
      if(version!==generation.current)return
      const text=await api.dictate(pcm)
      if(version!==generation.current)return
      draft([chat.draft,text].filter(Boolean).join(' ').slice(0,8000))
    }catch{
      if(version!==generation.current)return
      setError('Could not transcribe. Check the microphone and voice setup, then hold longer or type.')
    }finally{if(version===generation.current)setPhase('')}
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
  },[phase,chat.draft,mic,speaking])
  const pushActive=['Opening microphone','Listening','Transcribing'].includes(phase)
  const hasDraft=!!chat.draft
  const current=useRef({phase,speaking,following,chat,send})
  current.current={phase,speaking,following,chat,send}
  useEffect(()=>{
    if(!following||speaking||!idle){followDeadline.current=0;return}
    if(mic!=='wake'||chat.draft||!awake){setFollowing(false);return}
    // A phrase submitted in time can finish decoding without renewing the window.
    if(!followDeadline.current)followDeadline.current=performance.now()+followMs
    if(decoding)return
    const timer=setTimeout(()=>setFollowing(false),Math.max(0,followDeadline.current-performance.now()))
    return ()=>clearTimeout(timer)
  },[following,speaking,idle,mic,chat.draft,awake,decoding])
  useEffect(()=>{
    if((mic!=='wake'&&mic!=='strict')||pushActive||hasDraft||chat.scope!==1)return
    let closed=false
    const version=generation.current
    const valid=()=>!closed&&version===generation.current
    const allowed=()=>valid()&&!current.current.chat.draft&&!document.querySelector('dialog[open]')
    function lost(){
      if(!valid())return
      void api.microphone('push')
      setError('Hands-free microphone unavailable. Check Windows permissions.')
    }
    const occupiedNow=()=>!!current.current.phase||current.current.speaking
    const capture=listen(allowed,async(pcm,startedBusy)=>{
      const before=current.current
      const occupied=startedBusy||occupiedNow()
      setDecoding(true)
      try{
        const intent=await api.hear(pcm,before.following&&!occupied,occupied)
        if(!intent||!allowed())return
        if(intent.action==='stop'||intent.action==='disable'){setFollowing(false);return}
        if(intent.action==='pause'){
          followDeadline.current=0
          setFollowing(mic==='wake')
          return
        }
        if(occupiedNow())return
        if(before.following&&!current.current.following)return
        await api.display('wake')
        if(!allowed()||current.current.phase)return
        if(intent.action==='ready')setFollowing(mic==='wake')
        else void current.current.send(intent.question)
      }catch{
        if(valid())setError('Voice recognition failed. Check the local Whisper setup.')
      }finally{if(valid())setDecoding(false)}
    },lost,meter,()=>occupiedNow()?'busy':current.current.following?'follow':'wake',
      pcm=>{void api.earlySpeech(pcm).catch(()=>{})})
    capture.then(()=>{if(valid())setListening(true)}).catch(lost)
    return ()=>{
      closed=true
      setListening(false)
      setDecoding(false)
      void capture.then(stop=>stop()).catch(()=>{})
    }
  },[mic,pushActive,chat.scope,chat.thread,hasDraft])
  const active=thinking||speaking||phase==='Listening'||phase==='Transcribing'||decoding||(following&&listening)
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
      {!chat.messages.length&&!pending&&!active&&<section>
        <svg className="orb" viewBox="-60 -60 120 120" aria-hidden="true">
          {Array.from({length:9},(_,i)=><ellipse key={i} rx={55-i*.45} ry={46+i*.6} transform={'rotate('+i*37+')'}/>)}
        </svg>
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
      {active&&<svg ref={wave} className="wave" data-mode={speaking?'speech':thinking||decoding||phase==='Transcribing'?'busy':'input'}
        viewBox="0 -24 400 48" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({length:9},(_,i)=>{
          const a=10-i*2.5
          return <path key={i} d={'M0 0 C80 0 92 '+a*3+' 146 0 S222 '+(-a*2)+' 270 0 S338 0 400 0'}/>
        })}
      </svg>}
      <div className="voiceBar" data-capture={phase==='Listening'||listening}>
        <div role="status">{error||phase||(speaking?'Speaking':(mic==='wake'||mic==='strict')&&hasDraft?'Voice paused for draft':listening?(decoding?'Recognizing speech…':following?'Listening for follow-up':'Listening for “Hey Jarvis”'):'')}</div>
        {following&&<button onClick={()=>setFollowing(false)}>End</button>}
        <button aria-label="Microphone settings" onClick={()=>{setFollowing(false);settings.current?.showModal()}}>
          {mic==='off'?'Mic off':(mic==='wake'||mic==='strict')?'Hands-free':'F8 · Mic'}
        </button>
      </div>
      <dialog ref={settings} aria-label="Microphone controls">
        <div className="dialogTitle"><h2>Microphone</h2><button onClick={()=>settings.current?.close()}>Close</button></div>
        <p>Hold F8 to dictate and review before sending. Mute controls speech output separately.</p>
        <button onClick={()=>void chooseMic('push')}>Use push-to-talk only</button>
        <p>Hands-free uses local Whisper on nearby speech, including in the tray. Anyone nearby can speak. Say “Hey Jarvis” followed by a question. Recognized requests go straight to Main chat and are saved there. No audio is saved.</p>
        <p>Manual launch remembers your choice. Start every request with “Hey Jarvis”. After sleep or lock, turn listening back on here. Choose push-to-talk only to forget this setting.</p>
        <button disabled={mic==='strict'||chat.scope!==1||!idle} onClick={()=>void chooseMic('strict')}>Listen when I open Jarvis</button>
        <p>Session only replaces that preference. After a reply, speak within 12 seconds without repeating the wake phrase. Say “Hey Jarvis, wait” to interrupt and continue, “Hey Jarvis, stop” to end the turn or “Hey Jarvis, stop listening” to disable the mic.</p>
        <button disabled={mic==='wake'||chat.scope!==1||!idle} onClick={()=>void chooseMic('wake')}>Enable Hey Jarvis for this session</button>
        <button disabled={mic==='off'} onClick={()=>void chooseMic('off')}>Disable microphone</button>
      </dialog>
      <div className="composer" aria-busy={!idle}>
        <textarea ref={input} aria-label="Message" placeholder="Message Jarvis…" maxLength={8000}
          value={chat.draft} readOnly={!idle&&!thinking} onChange={e=>draft(e.target.value)}
          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}}/>
        <button disabled={mic==='off'} aria-label="Hold to talk" onPointerDown={e=>{
          if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId);start()}
        }} onLostPointerCapture={()=>void finish()} onKeyDown={e=>{
          if(e.key===' '&&!e.repeat)start()
        }} onKeyUp={e=>{if(e.key===' ')void finish()}}><Mic/></button>
        {(thinking||speaking)&&<button onClick={()=>{setFollowing(false);void api.stop()}}>Stop</button>}
        <button className="send"  aria-label="Send" disabled={!idle||!chat.draft.trim()} onClick={()=>void send()}><ArrowUp/></button>
      </div>
      <small><ShieldCheck size={16}/> Local AI <span>{online||'No available model'}</span>
        {chat.scope===1&&<Personalize disabled={!idle} mic={mic}/>}
        {chat.scope===1&&<Routines disabled={!idle}/>}
        {chat.scope===1&&<Desktop disabled={!idle}/>}
        {chat.scope===1&&<Connections awake={awake} disabled={!idle}/>}
        {chat.scope===1&&<Storage disabled={!idle} reload={library.reload}/>}
        <button disabled={!idle} onClick={()=>{draft(('Research: '+chat.draft).slice(0,8000));input.current?.focus()}}>Research</button>
        <Skills key={chat.scope} scope={chat.scope} idle={idle}/>
        <button onClick={()=>api.display('float')}>Float</button>
        <button onClick={async()=>{setRouting(await api.routing());setTiming(await api.timing());if(!testing)await colibri("status");benchmarks.current?.showModal()}}>Models</button>
      </small>
      <dialog ref={benchmarks} aria-label="Local models">
        <div className="dialogTitle"><h2>Local models</h2><button onClick={()=>benchmarks.current?.close()}>Close</button></div>
        <p>Jarvis prefers 2B for greetings, 4B for conversation and research, Coder 7B for code and 30B for advanced planning when memory permits.</p>
        {routing&&<p>Last task · {routing}</p>}
        {timing&&<details><summary>Recent chat timings (newest first)</summary>
          <p>Recognition shows the wait after silence detection. Text and speech times start after input.</p>
          {timing.split('\n').map((line,i)=><p key={i}>{line}</p>)}
        </details>}
        <h3>Optional Colibri</h3>
        <p>Only enable a server you trust at 127.0.0.1:8000. After sample tests it may receive planning, research and complex coding content across projects until Jarvis quits. No downloads.</p>
        <p role="status">{engine.message}</p>
        <button disabled={testing} onClick={()=>colibri(engine.enabled?'disable':engine.ready?'enable':'scan')}>
          {engine.enabled?'Disable Colibri':engine.ready?'Test and enable Colibri':'Check Colibri'}
        </button>
        <p>Compare installed Ollama models using short chat, planning and coding exercises. Results guide future requests on this PC.</p>
        <button disabled={testing} onClick={()=>benchmark()}>{testing?'Testing models…':'Run benchmarks'}</button>
        <p>Compare chat speed with one warm-up and three timed answers to the same simple question per model. This comparison leaves routing unchanged.</p>
        <button disabled={testing} onClick={()=>benchmark(true)}>Compare 2B and 4B</button>
        {results.map(line=><p key={line}>{line}</p>)}
      </dialog>
    </footer>
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
