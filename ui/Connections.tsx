import {useState,useRef,useEffect} from 'react'
import {services,type Grant,type Service,type ConnectionRequest} from '../core/permissions'

function title(service:Service,right:string){
  return (services[service] as Record<string,string>)[right]
}

export function Connections({awake,disabled}:{awake:boolean,disabled:boolean}){
  const dialog=useRef<HTMLDialogElement>(null)
  const sequence=useRef(0)
  const [service,setService]=useState<Service>('GitHub')
  const [items,setItems]=useState<Grant[]>([])
  const [pending,setPending]=useState<Grant>()
  const [results,setResults]=useState<string[]>()
  const [busy,setBusy]=useState('')
  const [error,setError]=useState('')
  const [now,setNow]=useState(Date.now())
  const [visible,setVisible]=useState(false)
  useEffect(()=>{
    if(!visible||!awake)return
    const timer=setInterval(()=>{if(!document.hidden)setNow(Date.now())},1000)
    return ()=>clearInterval(timer)
  },[awake,visible])
  async function run(request:ConnectionRequest){
    const call=++sequence.current
    setBusy(request.action)
    setError('')
    setResults(undefined)
    try{
      const result=await window.jarvis.connections(request)
      if(sequence.current!==call)return
      setItems(result.items)
      setPending(result.pending)
      setResults(result.results)
      setNow(Date.now())
    }catch{
      if(sequence.current!==call)return
      setError(request.action==='disconnect'||request.action==='revoke'?
        'Could not finish removing access. Check Windows Credential Manager and retry.':
        'Check your app registration and permissions. Disconnect an existing account before reconnecting it.')
    }finally{if(sequence.current===call)setBusy('')}
  }
  function close(){
    if(busy==='approve')return
    sequence.current++
    setBusy('')
    void window.jarvis.connections({action:'cancel'})
    setPending(undefined)
    setResults(undefined)
    setVisible(false)
    dialog.current?.close()
  }
  return <>
    <button disabled={disabled||!!busy} onClick={()=>{setVisible(true);dialog.current?.showModal();void run({action:'list'})}}>Connections</button>
    <dialog ref={dialog} className="planner storage" aria-label="Connections" onCancel={e=>{e.preventDefault();close()}}>
      {visible&&<>
        <div className="dialogTitle"><h2>Connections</h2><button disabled={busy==='approve'} onClick={close}>Close</button></div>
        {error&&<p role="alert">{error}</p>}
        {busy==='signin'&&<p>Finish sign-in in your browser. Close this panel to cancel.</p>}
        {results&&<div className="entry" aria-live="polite">{results.length?results.join('\n'):'No items found.'}</div>}
        {pending?<div>
          <h3>Review access · {pending.service}</h3>
          <p>{pending.label} · ID {pending.account}</p>
          <ul>{pending.rights.map(right=><li key={right}>{title(pending.service,right)}</li>)}</ul>
          <p>Temporary access ends in 15 minutes or on exit. Saved access uses Windows Credential Manager. Provider expiry can end either grant earlier.</p>
          <div className="actions">
            <button disabled={!!busy} onClick={()=>void run({action:'cancel'})}>Cancel</button>
            <button disabled={!!busy} onClick={()=>void run({action:'approve',id:pending.id,saved:false})}>Allow 15 minutes</button>
            <button disabled={!!busy} className="send" onClick={()=>void run({action:'approve',id:pending.id,saved:true})}>Save access on this PC</button>
          </div>
        </div>:<>
          <p>Only Main chat can open these controls. Results stay in this panel. Disconnect removes local access. Remove provider consent separately in account settings.</p>
          {items.map(item=>{
            const expired=!!item.until&&item.until<=now
            return <div key={item.id} className="entry">
              <b>{item.service} · {item.label}</b>
              {expired?'Expired':item.saved?'Saved on this PC':'Temporary'}{item.until?' · '+new Date(item.until).toLocaleString():''}
              {item.rights.map(right=><div key={right} className="actions">
                <button disabled={!!busy||expired} onClick={()=>void run({action:'read',id:item.id,right})}>{title(item.service,right)}</button>
                <button disabled={!!busy&&busy!=='read'} aria-label={'Revoke '+title(item.service,right)} onClick={()=>void run({action:'revoke',id:item.id,right})}>Revoke</button>
              </div>)}
              <button disabled={!!busy&&busy!=='read'} onClick={()=>void run({action:'disconnect',id:item.id})}>Disconnect {item.service}</button>
            </div>
          })}
          <fieldset disabled={!!busy}>
            <legend>Connect an account</legend>
            <label>Provider<select value={service} onChange={e=>setService(e.target.value as Service)}>
              {Object.keys(services).map(name=><option key={name}>{name}</option>)}
            </select></label>
            <p>{service==='GitHub'?'Use your GitHub OAuth app with device flow enabled. This requests read:user and public access.':
              service==='Google'?'Use your Google desktop client. Jarvis requests identity, email and the selected scopes.':
              'Requires LinkedIn native PKCE approval and OpenID Connect. Profile editing, messaging, scraping and job submissions are unavailable.'}</p>
            <form key={service} autoComplete="off" onSubmit={event=>{
              event.preventDefault()
              const data=new FormData(event.currentTarget)
              const rights=data.getAll('right').map(String)
              if(!rights.length){setError('Select at least one permission.');return}
              const client=String(data.get('client')).trim()
              const secret=String(data.get('secret')??'').trim()
              event.currentTarget.reset()
              void run({action:'signin',login:{service,client,secret,rights}})
            }}>
              <label>OAuth client ID<input required name="client" maxLength={200}/></label>
              {service==='Google'&&<label>Desktop client secret if required<input name="secret" type="password" autoComplete="off"/></label>}
              {Object.entries(services[service]).map(([key,label])=>
                <label className="permission" key={key}><input type="checkbox" name="right" value={key}/> {label}</label>)}
              <p>Sign-in checks your identity. Approve the account and duration here before using any operation.</p>
              <button className="send">Sign in with {service}</button>
            </form>
          </fieldset>
        </>}
      </>}
    </dialog>
  </>
}
