import {useEffect,useRef,useState} from 'react'
import type {Routine,ScheduleAction,ScheduleState} from '../core/schedule'

const blank:Routine={kind:'Reminder',title:'',time:'09:00',date:'',repeat:'Once',missed:'Ask',notify:false}

export function Routines({disabled}:{disabled:boolean}){
  const panel=useRef<HTMLDialogElement>(null)
  const [state,setState]=useState<ScheduleState>()
  const [draft,setDraft]=useState(blank)
  const [edit,setEdit]=useState<number>()
  const [error,setError]=useState('')
  const [prefs,setPrefs]=useState<ScheduleState['settings']>()
  const [remove,setRemove]=useState<number>()
  async function act(request:ScheduleAction){
    try{
      const data=await window.jarvis.routines(request)
      setState(data)
      if(request.action==='settings')setPrefs(undefined)
      if(request.action==='save'||request.action==='delete'){
        setDraft(blank)
        setEdit(undefined)
        setRemove(undefined)
      }
      setError('')
    }catch{
      setError(request.action==='save'?'Enter a name and a valid future time.':request.action==='settings'?
        'Choose different start and end times.':'Routine unavailable. Reopen Routines and try again.')
    }
  }
  useEffect(()=>{
    const refresh=()=>void act({action:'list'})
    refresh()
    return window.jarvis.routineUpdates(refresh)
  },[])
  const count=state?.entries.filter(r=>r.unread).length??0
  const settings=prefs??state?.settings
  function update(values:Partial<Routine>){setDraft({...draft,...values})}
  return <>
    <button disabled={disabled} aria-label="Routines" onClick={()=>{panel.current?.showModal();void act({action:'list'})}}>
      Routines{count>0?' ('+count+')':''}
    </button>
    <dialog className="routines" aria-label="Local routines" ref={panel} onClose={()=>{setRemove(undefined);setPrefs(undefined)}}>
      <div className="dialogTitle"><h2>Routines</h2><button onClick={()=>panel.current?.close()}>Close</button></div>
      <p>Local time · Runs while Jarvis is open or in the tray. Missed repeats are grouped into one decision or result.</p>
      {error&&<p role="alert">{error}</p>}
      {settings&&<details>
        <summary>Notifications and quiet hours</summary>
        <label><input type="checkbox" checked={settings.alerts} onChange={e=>setPrefs({...settings,alerts:e.target.checked})}/> Allow Windows alerts</label>
        <div className="actions">
          <label><input type="checkbox" checked={settings.quietHours} onChange={e=>setPrefs({...settings,quietHours:e.target.checked})}/> Quiet hours</label>
          <label>Quiet from <input type="time" value={settings.start} onChange={e=>setPrefs({...settings,start:e.target.value})}/></label>
          <label>Until <input type="time" value={settings.end} onChange={e=>setPrefs({...settings,end:e.target.value})}/></label>
          <button disabled={!prefs} onClick={()=>void act({action:'settings',settings})}>Save preferences</button>
        </div>
        <p>Quiet hours suppress Windows alerts. Results stay here.</p>
      </details>}
      {state?.entries.some(r=>r.unread&&!r.pending)&&<button onClick={()=>void act({action:'read'})}>Mark results read</button>}
      {state?.entries.map(r=><div className="entry" key={r.id}>
        <b>{r.title}{r.unread?' · New':''}</b>
        {r.kind} · {r.repeat} · {r.missed} · {r.notify?'Windows alerts':'In app only'}
        <div>{r.paused?'Paused':r.pending?'Missed · Review needed':r.due?'Next':'Finished'} {r.due.replace('T',' ')}</div>
        {r.result&&<div>{r.result}</div>}
        <div className="actions">
          {r.pending&&!r.paused&&<>
            <button onClick={()=>void act({action:'run',id:r.id})}>Run now</button>
            <button onClick={()=>void act({action:'skip',id:r.id})}>Skip this run</button>
          </>}
          {r.due&&<button onClick={()=>void act({action:r.paused?'resume':'pause',id:r.id})}>{r.paused?'Resume':'Pause'}</button>}
          <button onClick={()=>{
            setEdit(r.id);setDraft(r);panel.current?.querySelector('form')?.scrollIntoView()
          }}>Edit</button>
          {remove===r.id?<><button onClick={()=>void act({action:'delete',id:r.id})}>Confirm delete</button>
            <button onClick={()=>setRemove(undefined)}>Keep</button></>:<button onClick={()=>setRemove(r.id)}>Delete</button>}
        </div>
      </div>)}
      <form onSubmit={e=>{e.preventDefault();void act({action:'save',routine:draft,id:edit})}}>
        <h3>{edit?'Edit routine':'New routine'}</h3>
        <label>Routine name <input required maxLength={100} value={draft.title} onChange={e=>update({title:e.target.value})}/></label>
        <label>Task <select aria-label="Task" value={draft.kind} onChange={e=>update({kind:e.target.value as Routine['kind']})}>
          <option>Reminder</option><option>Project summary</option>
        </select></label>
        <p>{draft.kind==='Reminder'?'Display the routine name here when due.':'Count development runs by status without reading chat contents.'}</p>
        <label>Repeat <select aria-label="Repeat" value={draft.repeat} onChange={e=>update({repeat:e.target.value as Routine['repeat']})}>
          <option>Once</option><option>Daily</option><option>Weekdays</option>
        </select></label>
        {draft.repeat==='Once'&&<label>Date <input required type="date" value={draft.date} onChange={e=>update({date:e.target.value})}/></label>}
        <label>Local time <input required type="time" value={draft.time} onChange={e=>update({time:e.target.value})}/></label>
        <label>If missed <select aria-label="If missed" value={draft.missed} onChange={e=>update({missed:e.target.value as Routine['missed']})}>
          <option>Ask</option><option>Catch up</option><option>Skip</option>
        </select></label>
        <label><input type="checkbox" checked={draft.notify} onChange={e=>update({notify:e.target.checked})}/> Request a Windows alert</label>
        {edit&&<p>Saving replaces the previous result and any pending decision, then activates the new schedule.</p>}
        <div className="actions"><button type="submit">{edit?'Approve changes':'Approve routine'}</button>
          {edit&&<button type="button" onClick={()=>{setEdit(undefined);setDraft(blank)}}>Cancel edit</button>}</div>
      </form>
    </dialog>
  </>
}
