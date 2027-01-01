import {useEffect,useRef,useState} from 'react'
import type {Inspection,Report} from '../core/noca'

export function Noca({back}:{back:()=>void}){
  const [mode,setMode]=useState<Inspection['mode']>('demo')
  const [target,setTarget]=useState('')
  const [check,setCheck]=useState<Inspection['check']>('all')
  const [explain,setExplain]=useState(false)
  const [running,setRunning]=useState(false)
  const [report,setReport]=useState<Report>()
  const [message,setMessage]=useState('')
  const revision=useRef(0)
  function cancel(){
    revision.current++
    setReport(undefined)
    setRunning(false)
    setMessage('Stopped. No further checks will run.')
    void window.jarvis.stopInspection()
  }
  useEffect(()=>{
    const remove=window.jarvis.clearInspection(cancel)
    return ()=>{remove();revision.current++;void window.jarvis.stopInspection()}
  },[])
  async function inspect(){
    const version=++revision.current
    setRunning(true)
    setMessage('')
    setReport(undefined)
    try{
      const result=await window.jarvis.inspectTarget({target:mode==='demo'?'demo':target,mode,check,explain})
      if(version===revision.current)setReport(result)
    }catch{
      if(version===revision.current)setMessage('Inspection cancelled or unavailable. Check the linked Lite session and allowed routes.')
    }finally{if(version===revision.current)setRunning(false)}
  }
  return <>
    <button disabled={running} onClick={back}>Back to Windows</button>
    <p>Read an isolated workspace without moving your mouse or typing on your desktop.</p>
    <fieldset disabled={running} onChange={()=>{setReport(undefined);setMessage('')}}>
      <label>Source <select value={mode} onChange={e=>setMode(e.target.value as Inspection['mode'])}>
        <option value="demo">Simulation</option><option value="live">Connected NOCA Lite</option>
      </select></label>
      {mode==='live'?<>
        <label>NOCA sandbox name<input type="text" maxLength={63} value={target} placeholder="lite-1" onChange={e=>setTarget(e.target.value)}/></label>
        <p>Requires Ubuntu on WSL and an existing linked Lite session. NOCA records request metadata. Each inspection requires approval.</p>
      </>:<p>Sample data only. No connection to a target.</p>}
      <label>Inspect <select value={check} onChange={e=>setCheck(e.target.value as Inspection['check'])}>
        <option value="all">All three checks</option><option value="computer">Desktop windows</option>
        <option value="browser">Browser sessions</option><option value="terminal">Working directory</option>
      </select></label>
      <label><input type="checkbox" checked={explain} onChange={e=>setExplain(e.target.checked)}/> Explain counts and availability with local Ollama</label>
    </fieldset>
    <div className="actions">{running?<button onClick={cancel}>Stop inspection</button>:
      <button disabled={mode==='live'&&!/^[a-z0-9][a-z0-9-]{0,62}$/.test(target)} onClick={()=>void inspect()}>
        {mode==='demo'?'Run simulation':'Review inspection'}
      </button>}</div>
    <div aria-live="polite">
      {running?'Checking workspace...':message}
      {report&&<><h3>{report.source}</h3>
        {report.findings.map(f=><p key={f.label}>{f.label} <strong>{f.value}</strong></p>)}
        {report.explanation&&<p>{report.explanation}</p>}</>}
    </div>
  </>
}
