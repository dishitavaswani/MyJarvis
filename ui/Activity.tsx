import {useEffect,useRef,useState} from 'react'
import type {Run} from '../core/coordinator'

function versions(before:string|null,after:string|null){
  return <div className="versions">
    <pre>{before??'File absent'}</pre><pre>{after??'File absent'}</pre>
  </div>
}

export function Activity({project}:{project:number}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [run,setRun]=useState<Run>()
  const [error,setError]=useState('')
  const [visible,setVisible]=useState(false)
  const [waiting,setWaiting]=useState(false)
  async function review(action:'open'|'apply'){
    if(!run||waiting)return
    setWaiting(true)
    setError('')
    try{setRun(await window.jarvis.review(project,run.revision,action))}
    catch{setError('Could not '+action+' the build. Check the approved files and destination folder.')}
    finally{setWaiting(false)}
  }
  useEffect(()=>{
    if(!visible)return
    let active=true
    async function update(){
      try{
        const value=await window.jarvis.activity(project)
        if(active)setRun(value)
      }catch{if(active)setError('Could not refresh activity.')}
    }
    void update()
    const timer=setInterval(update,900)
    return ()=>{active=false;clearInterval(timer)}
  },[visible,project])
  async function control(action:string){
    if(!run)return
    try{
      setError('')
      setRun(await window.jarvis.control(project,run.revision,action))
    }catch{setError('Check the active plan and its documents, then reopen Activity.')}
  }
  return <>
    <button onClick={()=>{setVisible(true);dialog.current?.showModal()}}>Activity</button>
    <dialog className="activity" ref={dialog} onClose={()=>setVisible(false)} aria-label="Activity">
      <div className="dialogTitle"><h2>Project activity</h2><button onClick={()=>dialog.current?.close()}>Close</button></div>
      {error&&<p role="alert">{error}</p>}
      {!run?<p>Queue work from the reviewed plan.</p>:<>
        <strong>v{run.revision} · {run.state}</strong>
        <time>{new Date(run.updated).toLocaleString()}</time>
        <p role="status">{run.detail}</p>
        {run.evidence?.map(step=><p key={step}>✓ {step}</p>)}
        {run.lesson&&<div><p>Saved for this project · {run.lesson}</p>
          <button onClick={()=>control('forget')}>Forget lesson</button></div>}
        {run.state==='Checked'&&run.suggestion&&run.suggestion!==run.lesson&&<div>
          <p>Suggested lesson for future coding in this project · {run.suggestion}</p>
          <button onClick={()=>control('learn')}>{run.lesson?'Replace saved lesson':'Save project lesson'}</button>
        </div>}
        {(['Review','Applied'].includes(run.state)||run.state==='Checked'&&run.reviewable)&&<div className="actions">
          <button className="send" disabled={waiting} onClick={()=>review('open')}>Open prototype</button>
          {run.state!=='Applied'&&<button disabled={!run.opened||waiting} onClick={()=>review('apply')}>Approve and apply</button>}
        </div>}
        {['Queued','Planning','Coding','Checking'].includes(run.state)&&<button onClick={()=>control('pause')}>Pause</button>}
        {['Paused','Blocked'].includes(run.state)&&<button onClick={()=>control('resume')}>Resume</button>}
        {['Conflict','Checked'].includes(run.state)&&<button onClick={()=>control('recheck')}>Recheck owner edits</button>}
        {Object.entries(run.conflicts).map(([file,owner])=><div key={file}>
          <h3>{file} · Your version / Agent version</h3>{versions(owner,run.working[file])}
        </div>)}
        {run.tasks.map((task,index)=><div className="entry" key={task.file}>
          <b>{task.file} · {index<run.index?'Passed':index===run.index?run.state:'Queued'}</b>
          <p>{task.goal}</p>
          {task.attempts.map((attempt,i)=><details key={i}>
            <summary>{i?'Repair '+i:'First proposal'} · {attempt.error?'Failed':'Passed'}</summary>
            {attempt.error&&<p>{attempt.error}</p>}
            <small>{i?'Previous attempt':'Original'} / {run.tracker?'Tracker build':'OpenCode proposal'}</small>
            {versions(i?task.attempts[i-1].source:run.baseline[task.file],attempt.source)}
          </details>)}
        </div>)}
      </>}
    </dialog>
  </>
}
