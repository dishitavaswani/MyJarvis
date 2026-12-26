import {useRef,useState} from 'react'
import type {Bridge,Fact} from '../desktop/preload'

type Status=Awaited<ReturnType<Bridge['storage']>>
type Request=Parameters<Bridge['storage']>[0]
export function Storage({disabled,reload}:{disabled:boolean,reload:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [state,setState]=useState<Status>()
  const [facts,setFacts]=useState<Fact[]>([])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [service,setService]=useState<'Drive'|'Supabase'>('Supabase')
  const [confirm,setConfirm]=useState<Request>()
  const [note,setNote]=useState('')
  function ask(request:Request,message:string){
    setConfirm(request)
    setNote(message)
  }
  async function run(request:Request){
    setBusy(true)
    setError('')
    setConfirm(undefined)
    try{
      const result=await window.jarvis.storage(request)
      setState(result)
      setFacts(await window.jarvis.facts())
      if(request.action==='remote')reload()
    }catch(e){
      setError(String(e).includes('cap exceeded')?'Local storage cap exceeded.':'Check the session, selected file and destination. A different account cannot take over a linked queue.')
    }finally{setBusy(false)}
  }
  return <>
    <button disabled={disabled} onClick={()=>{dialog.current?.showModal();void run({action:'status'})}}>Storage</button>
    <dialog ref={dialog} className="planner storage" aria-label="Storage" onCancel={e=>{if(busy)e.preventDefault()}}
      onClose={()=>{setConfirm(undefined);setState(undefined);setFacts([])}}>
      <div className="dialogTitle"><h2>Storage</h2><button disabled={busy} onClick={()=>dialog.current?.close()}>Close</button></div>
      {error&&<p role="alert">{error}</p>}
      {busy&&<p aria-live="polite">Working…</p>}
      {confirm?<div>
        <p>{note}</p>
        <div className="actions"><button onClick={()=>setConfirm(undefined)}>Cancel</button>
          <button className="send" onClick={()=>void run(confirm)}>Confirm</button></div>
      </div>:state&&<fieldset disabled={busy}>
        <p>SQLite on this PC · Nothing uploads until you sync. Each service stays linked to its first sync destination.</p>
        <p>Supabase · {state.memory??'Disconnected'}<br/>Drive · {state.drive??'Disconnected'}</p>
        <details><summary>Connect a temporary session</summary>
          <p>Use only your own short-lived user access token. Never enter passwords, refresh tokens or service keys. Credentials stay in memory until disconnect or exit.</p>
          <label>Service<select value={service} onChange={e=>setService(e.target.value as typeof service)}>
            <option>Supabase</option><option>Drive</option></select></label>
          <form key={service} autoComplete="off" onSubmit={e=>{
            e.preventDefault()
            const data=new FormData(e.currentTarget)
            const get=(name:string)=>String(data.get(name)??'').trim()
            void run({action:'connect',credentials:{service,token:get('token'),project:get('project'),publishable:get('publishable')}})
            e.currentTarget.reset()
          }}>
            {service==='Supabase'?<>
              <label>Project reference<input name="project" required/></label>
              <label>Publishable key<input name="publishable" required/></label>
            </>:<p>Use a Google access token with the drive.file scope.</p>}
            <label>User access token<input name="token" type="password" autoComplete="off" required/></label>
            <button>Connect {service}</button>
          </form>
        </details>
        <div className="actions">
          <button disabled={!state.memory&&!state.drive} className="send" onClick={()=>ask({action:'sync'},
            'Sync queued additions, edits and removals with these destinations. Supabase '+(state.memory??'offline')+' · Drive '+(state.drive??'offline'))}>Sync now</button>
          <button onClick={()=>void run({action:'disconnect'})}>Disconnect sessions</button>
        </div>
        {state.notices.map((line,i)=><p key={i} role="alert">{line}</p>)}
        <p>Local safety caps count selected content, including pending changes. Check provider dashboards for billed usage.</p>
        <div className="blueprint">
          <div><h3>Supabase memories</h3>
            <p>{state.usage.memory.toLocaleString()} / {state.limits.memory.toLocaleString()} bytes</p>
            <meter min={0} max={state.limits.memory} value={state.usage.memory} aria-label="Memory usage"/>
            {!facts.length&&<p>Review and save a fact in Memory first.</p>}
            {facts.filter(f=>!state.records.some(r=>r.fact===f.id)).map(f=><div className="entry" key={f.id}>
              <b>Local only</b>{f.text}
              <button onClick={()=>ask({action:'share',fact:f.id},'Queue this fact and future edits for Supabase? Only the fact text and tracking IDs will be sent. '+f.text)}>Queue for Supabase</button>
            </div>)}
            {state.records.map(r=><div className="entry" key={r.fact}>
              <b>{r.state} · #{r.fact}</b>
              {r.removing?'Remove cloud copy':facts.find(f=>f.id===r.fact)?.text}
              {r.conflict&&<>
                {!r.removing&&<p>Cloud copy · {r.remote??'Deleted'}</p>}
                <button onClick={()=>ask({action:'local',fact:r.fact},'Replace the observed cloud version on next sync?')}>{r.removing?'Confirm cloud removal':'Keep local version'}</button>
                {!r.removing&&<button onClick={()=>ask({action:'remote',fact:r.fact},'Replace or delete this local fact with the displayed cloud version? This also retires earlier chat history from automatic recall.')}>Use cloud version</button>}
              </>}
              {!r.removing&&<button onClick={()=>ask({action:'stop',fact:r.fact},'Keep the local memory and remove the shared text on next sync?')}>Stop sharing</button>}
            </div>)}
          </div>
          <div><h3>Drive snapshots</h3>
            <p>{state.usage.files.toLocaleString()} / {state.limits.files.toLocaleString()} bytes</p>
            <meter min={0} max={state.limits.files} value={state.usage.files} aria-label="Snapshot usage"/>
            <p>Up to 2 MiB each · TXT, MD, CSV, PDF, PNG, JPG, DOCX and XLSX</p>
            <button onClick={()=>void run({action:'file'})}>Select file</button>
            {state.files.map(f=><div className="entry" key={f.id}><b>{f.state}</b>{f.name} · {f.size} bytes
              {f.state==='Removing'&&<button onClick={()=>ask({action:'dismiss',id:f.id},'Stop retrying removal and clear the local entry? Any remaining Drive copy must be removed manually.')}>Stop removal attempts</button>}
              {f.state!=='Removing'&&<button onClick={()=>ask({action:'remove',id:f.id},'Cancel this snapshot or move its Drive copy to Trash at next sync? Your original stays on this PC.')}>Remove snapshot</button>}
            </div>)}
          </div>
        </div>
      </fieldset>}
    </dialog>
  </>
}
