import {Noca} from './Noca'
import {useEffect,useRef,useState} from 'react'
import type {DesktopState} from '../desktop/control'

const empty:DesktopState={stage:'Idle',mode:'Observe',titles:[],steps:[],completed:0,note:''}
export function Desktop({disabled}:{disabled:boolean}){
  const [remote,setRemote]=useState(false)
  const panel=useRef<HTMLDialogElement>(null)
  const [state,setState]=useState(empty)
  const [left,setLeft]=useState(-1)
  const [right,setRight]=useState(-1)
  const {stage,mode,steps,titles,completed,note}=state
  const active=['Running','Paused','Confirming','Reading'].includes(stage)
  const act=window.jarvis.desktop
  useEffect(()=>window.jarvis.desktopState(setState),[])
  function plan(next:DesktopState['mode'],l:number,r:number){
    setLeft(l)
    setRight(r)
    void act({action:'plan',mode:next,left:l,right:r})
  }
  return <>
    <button disabled={disabled} onClick={()=>panel.current?.showModal()}>Desktop</button>
    <dialog className={remote?'planner noca':'planner'} aria-label="Desktop permissions" ref={panel} onClose={()=>{
      void act({action:'close'})
      setRemote(false)
      setState(empty)
      setLeft(-1)
      setRight(-1)
    }}>
      <div className="dialogTitle"><h2>{remote?'NOCA Lite':'Arrange windows'}</h2><button onClick={()=>panel.current?.close()}>Close</button></div>
      {remote?<Noca back={()=>setRemote(false)}/>:<>
      <button disabled={active} onClick={()=>{void act({action:'close'});setState(empty);setLeft(-1);setRight(-1);setRemote(true)}}>Inspect an isolated desktop</button>
      <p>Read titles and positions locally for visible, resizable windows. Restore minimized or maximized windows first. Closing this panel cancels remaining moves.</p>
      <button disabled={active} onClick={()=>{setLeft(-1);setRight(-1);void act({action:'scan'})}}>Scan windows</button>
      {!!titles.length&&<fieldset disabled={active||stage==='Done'}>
        <label>Mode <select value={mode} onChange={e=>plan(e.target.value as DesktopState['mode'],left,right)}>
          <option>Observe</option><option>Assist</option><option>Autonomous</option>
        </select></label>
        <p>Observe previews only. Assist asks before each move. Autonomous asks once for the selected layout.</p>
        {['Left','Right'].map((side,n)=><label key={side}>{side} half <select value={n?right:left}
          onChange={e=>plan(mode,n?left:Number(e.target.value),n?Number(e.target.value):right)}>
          <option value={-1}>Leave empty</option>
          {titles.map((title,i)=><option key={i} value={i} disabled={i===(n?left:right)}>{title}</option>)}
        </select></label>)}
      </fieldset>}
      <ol>{steps.map((step,i)=><li key={i}>{i<completed?'Moved · ':''}{step}</li>)}</ol>
      <p aria-live="polite">{stage} · {note}</p>
      <div className="actions">
        {stage==='Review'&&mode!=='Observe'&&steps.length>0&&<button onClick={()=>void act({action:'approve'})}>Review takeover</button>}
        {stage==='Running'&&<button onClick={()=>void act({action:'pause'})}>Pause</button>}
        {stage==='Paused'&&<button onClick={()=>void act({action:'resume'})}>Resume</button>}
        {active&&<><button onClick={()=>void act({action:'take'})}>Take over</button>
          <button onClick={()=>void act({action:'stop'})}>Emergency stop</button></>}
      </div>
      </>}
    </dialog>
  </>
}
