import {useEffect,useRef,useState} from 'react'
import type {Preferences,ProfileAction,Style,VisitReply} from '../core/personal'
import type {MicMode} from '../core/voice'
import {record} from './record'

const api=window.jarvis
export function Personalize({mic,disabled}:{mic:MicMode,disabled:boolean}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [voices,setVoices]=useState<{names:string[],selected:string}>()
  async function speakers(name?:string){
    const token=generation.current
    setVoices(undefined)
    try{
      const list=await api.speakers(name)
      if(token===generation.current)setVoices(list)
    }catch{if(token===generation.current)setMessage('Could not load local voices.')}
  }
  const [prefs,setPrefs]=useState<Preferences>()
  const [name,setName]=useState('')
  const [consent,setConsent]=useState(false)
  const [questions,setQuestions]=useState(false)
  const [visit,setVisit]=useState<VisitReply>()
  const [message,setMessage]=useState('')
  const [working,setWorking]=useState(false)
  const [remove,setRemove]=useState<number>()
  const [count,setCount]=useState(0)
  const samples=useRef<Int16Array[]>([])
  const generation=useRef(0)
  const stop=useRef<(()=>Int16Array)|undefined>(undefined)
  function reset(){
    generation.current++
    stop.current?.()
    stop.current=undefined
    samples.current=[]
    setCount(0)
    setWorking(false)
    setConsent(false)
    setName('')
    setQuestions(false)
    setRemove(undefined)
    setMessage('')
  }
  useEffect(()=>api.visitExpired(()=>{
    reset()
    setVisit(old=>old?{text:'Visit paused. Please check in again.',questions:false}:undefined)
  }),[])
  useEffect(()=>{
    if(mic!=='push'){
      reset()
      setVisit(old=>old?{text:'Microphone unavailable. End this visit.',questions:false}:undefined)
    }
  },[mic])
  useEffect(()=>()=>{generation.current++;stop.current?.()},[])
  async function update(request:ProfileAction){
    const token=generation.current
    setWorking(true)
    setMessage('')
    try{
      const data=await api.profiles(request)
      if(token!==generation.current)return
      setPrefs(data)
      if(request.action==='enroll'||request.action==='remove')reset()
    }catch{
      if(token!==generation.current)return
      if(request.action==='enroll')reset()
      setMessage(request.action==='enroll'?'Could not enroll. Use a unique name and two clear, matching greetings.':'Could not update local preferences.')
    }finally{if(token===generation.current)setWorking(false)}
  }
  async function capture(kind:'enroll'|'hello'|'ask'){
    if(working||mic!=='push'||(kind!=='ask'&&!consent))return
    const token=generation.current
    setWorking(true)
    setMessage('Opening microphone…')
    try{
      const finish=await record()
      if(token!==generation.current){finish();return}
      stop.current=finish
      const seconds=kind==='ask'?7:4
      setMessage('Listening for '+seconds+' seconds…')
      await new Promise(resolve=>setTimeout(resolve,seconds*1000))
      if(token!==generation.current)return
      const pcm=finish()
      stop.current=undefined
      if(kind==='enroll'){
        samples.current.push(pcm)
        setCount(samples.current.length)
        setMessage('')
      }else{
        setMessage('Processing locally…')
        const answer=await api.visit(kind==='hello'?{action:kind,pcm,consent}:{action:kind,pcm})
        if(token!==generation.current)return
        setVisit(answer)
        setMessage('')
      }
    }catch{
      if(token===generation.current)setMessage('Could not hear that clearly. Check the microphone and try again.')
    }finally{if(token===generation.current)setWorking(false)}
  }
  async function start(){
    reset()
    try{setVisit(await api.visit({action:'start'}))}
    catch{setMessage('Switch to push-to-talk and try again.')}
  }
  async function leave(){
    reset()
    await api.visit({action:'end'})
    setVisit(undefined)
    dialog.current?.close()
  }
  return <>
    <button disabled={disabled} onClick={()=>{
      dialog.current?.showModal()
      void api.stop()
      void update({action:'read'})
      void speakers()
    }}>Personalize</button>
    <dialog className={'personal'+(visit?' guest':'')} aria-label="Personalization" ref={dialog}
      onCancel={e=>{e.preventDefault();void leave()}}>
      <div className="dialogTitle"><h2>{visit?'Guest visit':'Personalize Jarvis'}</h2>
        <button onClick={leave}>{visit?'End visit':'Close'}</button>
      </div>
      {!visit&&prefs&&<>
        <label>Reply style <select aria-label="Reply style" disabled={working} value={prefs.style}
          onChange={e=>void update({action:'style',style:e.target.value as Style})}>
          <option>Cinematic</option><option>Direct</option><option>Warm</option>
        </select></label>
        <label>Offline voice <select aria-label="Offline voice" disabled={!voices||working} value={voices?.selected??''}
          onChange={e=>void speakers(e.target.value)}>
          <option value="">System default</option>
          {voices?.names.map(v=><option key={v}>{v}</option>)}
        </select></label>
        <button disabled={!voices||working} onClick={()=>{setMessage('');void api.previewVoice().catch(()=>setMessage('Unmute Jarvis to hear the preview.'))}}>Preview voice</button>
        {voices?.selected.startsWith('Kokoro -')&&<p>Kokoro runs on this PC. It may take longer to speak. Windows speech is the backup.</p>}
        <p>Reply style changes wording and pacing. Jarvis speaks more gently when you describe a setback.</p>
        <h3>Friends</h3>
        <p>Voice matching is approximate. Use only with consent and stay present. Anyone with the keyboard can end a visit.</p>
        {prefs.friends.map(f=><div key={f.id} className="entry">
          <b>{f.name}</b>
          <div className="actions">
            <select disabled={working} aria-label={'Access for '+f.name} value={f.questions?'chat':'greet'}
              onChange={e=>void update({action:'access',id:f.id,questions:e.target.value==='chat'})}>
              <option value="greet">Greeting only</option><option value="chat">Greeting and local Q&amp;A</option>
            </select>
            {remove===f.id?<><button disabled={working} onClick={()=>void update({action:'remove',id:f.id})}>Confirm removal</button>
              <button onClick={()=>setRemove(undefined)}>Keep</button></>:
              <button disabled={working} onClick={()=>setRemove(f.id)}>Remove</button>}
          </div>
        </div>)}
        {prefs.friends.length>0&&<button disabled={working||mic!=='push'} onClick={start}>Start supervised visit</button>}
        <h3>Add a friend</h3>
        <label>Name <input maxLength={32} disabled={working||count>0} value={name} onChange={e=>setName(e.target.value)}/></label>
        <label><input type="checkbox" disabled={working} checked={questions} onChange={e=>setQuestions(e.target.checked)}/> Allow five minutes of offline general Q&amp;A after a match</label>
      </>}
      {visit&&<>
        <p>Local answers only. No chat history, personal data, tools or account access. The owner must supervise.</p>
        <p className="entry">{visit.text}</p>
      </>}
      {mic!=='push'?<p>Select push-to-talk in Microphone settings before recording.</p>:
        visit?.questions?<button disabled={working} onClick={()=>void capture('ask')}>Ask a question</button>:
        <>
          <p>Say “Hey Jarvis, nice to meet you” when listening starts. {visit?'One sample will be compared locally.':'Record twice. Only an encrypted voice profile and friend settings are saved on this PC. Remove them here anytime.'}</p>
          <label><input type="checkbox" checked={consent} onChange={e=>{
            if(!e.target.checked){reset();if(!visit)void api.visit({action:'end'})}
            else setConsent(true)
          }}/>{visit?' I consent to this voice check':' I consent to saving my voice profile'}</label>
          {visit?<button disabled={!consent||working} onClick={()=>void capture('hello')}>Check greeting</button>:
            count<2?<button disabled={!consent||!name.trim()||working} onClick={()=>void capture('enroll')}>Record sample {count+1} of 2</button>:
            <button disabled={!consent||working} onClick={()=>void update({action:'enroll',name,questions,consent,samples:samples.current})}>Save friend</button>}
        </>}
      <p aria-live="polite">{message}</p>
    </dialog>
  </>
}
