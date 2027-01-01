import {useEffect,useRef,useState} from 'react'
import type {Inspection,Report} from '../core/noca'
import {items,type BoardTask} from '../core/nocaTask'

export function Noca({back}:{back:()=>void}){
  const [mode,setMode]=useState<Inspection['mode']|'board'>('demo')
  const [title,setTitle]=useState('')
  const [selected,setSelected]=useState<string[]>([])
  const [kind,setKind]=useState<BoardTask['kind']>('form')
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
    setMessage(mode==='board'?'Stopped. Check the guest for changes already sent.':'Stopped. No further checks will run.')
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
      const request:Inspection|BoardTask=mode==='board'?
        (kind==='form'?{mode,kind,title}:{mode,kind,selected}):{target:mode==='demo'?'demo':target,mode,check,explain}
      const result=await window.jarvis.inspectTarget(request)
      if(version===revision.current)setReport(result)
    }catch{
      if(version===revision.current)setMessage(mode==='board'?'Task cancelled or unverified. Check the guest board before retrying.':
        'Inspection cancelled or unavailable. Check the linked Lite session and allowed routes.')
    }finally{if(version===revision.current)setRunning(false)}
  }
  return <>
    <button disabled={running} onClick={back}>Back to Windows</button>
    <p>{mode==='board'?'Guest only · jarvis-lite → jarvis-lab. Open the local board first. Use non-sensitive text.':
      'Read an isolated workspace without moving your mouse or typing on your desktop.'}</p>
    <fieldset disabled={running} onChange={()=>{setReport(undefined);setMessage('')}}>
      <label>Source <select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}>
        <option value="demo">Simulation</option><option value="live">Connected NOCA Lite</option>
        <option value="board">Local board tasks</option>
      </select></label>
      {mode==='board'?<>
        <label>Task <select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}>
          <option value="form">Save a task</option><option value="checklist">Complete checklist items</option>
        </select></label>
        {kind==='form'?<label>Task title<input type="text" maxLength={80} value={title} placeholder="Draft release notes" onChange={e=>setTitle(e.target.value)}/></label>:
          items.map(item=><label key={item}><input type="checkbox" checked={selected.includes(item)}
            onChange={e=>setSelected(e.target.checked?[...selected,item]:selected.filter(x=>x!==item))}/>{item}</label>)}
      </>:<>
      {mode==='live'?<>
        <label>NOCA sandbox name<input type="text" maxLength={63} value={target} placeholder="lite-1" onChange={e=>setTarget(e.target.value)}/></label>
        <p>Requires Ubuntu on WSL and an existing linked Lite session. NOCA records request metadata. Each inspection requires approval.</p>
      </>:<p>Sample data only. No connection to a target.</p>}
      <label>Inspect <select value={check} onChange={e=>setCheck(e.target.value as Inspection['check'])}>
        <option value="all">All three checks</option><option value="computer">Desktop windows</option>
        <option value="browser">Browser sessions</option><option value="terminal">Working directory</option>
      </select></label>
      <label><input type="checkbox" checked={explain} onChange={e=>setExplain(e.target.checked)}/> Explain counts and availability with local Ollama</label>
      </>}
    </fieldset>
    <div className="actions">{running?<button onClick={cancel}>{mode==='board'?'Stop task':'Stop inspection'}</button>:
      mode==='board'?<button disabled={kind==='form'?!/^[A-Za-z0-9][A-Za-z0-9 .,!?_()-]{0,79}$/.test(title)||title!==title.trim():!selected.length}
        onClick={()=>void inspect()}>Review task</button>:
      <button disabled={mode==='live'&&!/^[a-z0-9][a-z0-9-]{0,62}$/.test(target)} onClick={()=>void inspect()}>
        {mode==='demo'?'Run simulation':'Review inspection'}
      </button>}</div>
    <div aria-live="polite">
      {running?(mode==='board'?'Awaiting approval or verifying guest changes…':'Checking workspace...'):message}
      {report&&<><h3>{report.source}</h3>
        {report.findings.map(f=><p key={f.label}>{f.label} <strong>{f.value}</strong></p>)}
        {report.explanation&&<p>{report.explanation}</p>}</>}
    </div>
  </>
}
