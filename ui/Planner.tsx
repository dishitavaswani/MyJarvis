import {tracker} from '../core/preset'
import {useRef,useState} from 'react'
import type {Blueprint,Plan} from '../core/plans'

const empty:Blueprint={goal:'',scope:'',exclusions:'',architecture:'',design:'',milestones:'',checks:'',summary:'',questions:'None'}
const api=window.jarvis
export function Planner({name,disabled,navigate}:{name:string,disabled:boolean,navigate:(id:number)=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [plan,setPlan]=useState<Plan|null>(null)
  const [draft,setDraft]=useState(empty)
  const [title,setTitle]=useState(name)
  const [folder,setFolder]=useState('')
  const [ideas,setIdeas]=useState<string[]>([])
  const [idea,setIdea]=useState('')
  const [impact,setImpact]=useState('')
  const [editing,setEditing]=useState(false)
  const [pending,setPending]=useState('')
  const [error,setError]=useState('')
  const [reviewed,setReviewed]=useState(false)
  const [visible,setVisible]=useState(false)
  async function run(label:string,action:()=>Promise<void>){
    if(pending)return
    setPending(label)
    setError('')
    try{await action()}
    catch(e){setError(String(e).split('Error: ').at(-1)??'Request failed')}
    finally{setPending('')}
  }
  function display(value:Plan|null){
    setPlan(value)
    setDraft(value?.blueprint??empty)
    setFolder(value?.folder??'')
    setEditing(!value)
    setReviewed(false)
    setIdea('')
    setImpact('')
  }
  function open(){
    void run('Loading',async()=>{
      const state=await api.plan()
      display(state.plan)
      setIdeas(state.ideas)
      setTitle(name)
      setVisible(true)
      dialog.current?.showModal()
    })
  }
  async function approve(){
    const next=await api.approve(title,plan?.revision??0,draft,impact?idea:'')
    display(next)
    setIdeas(ideas.filter(item=>item!==idea))
    navigate(next.project)
  }
  function decide(save:boolean){
    void run('Saving',async()=>{
      setIdeas(await api.idea(idea,save))
      setIdea('')
      setImpact('')
    })
  }
  return <>
    <button disabled={disabled||!!pending} onClick={open}>Plan</button>
    <dialog ref={dialog} className="planner" aria-label="Project plan" onCancel={event=>{if(pending)event.preventDefault()}}
      onClose={()=>setVisible(false)}>
      {visible&&<>
        <div className="dialogTitle"><h2>{editing?'Review blueprint':'Approved plan v'+plan?.revision}</h2>
          <button disabled={!!pending} onClick={()=>dialog.current?.close()}>Close</button></div>
        <fieldset disabled={!!pending}>
          {editing?<div>
            {!name&&<label>Project name<input maxLength={60} value={title} onChange={e=>setTitle(e.target.value)}/></label>}
            {!plan&&<div className="actions">
              <button onClick={()=>{setDraft(tracker);if(!title)setTitle('Job application tracker')}}>Job application tracker</button>
              <button onClick={()=>run('Drafting from recent chat',async()=>setDraft(await api.outline()))}>Draft from chat</button>
              <button onClick={()=>run('Selecting folder',async()=>setFolder(await api.folder()))}>Choose folder</button>
            </div>}
            <p>{folder||'Select a folder to store the six project documents.'}</p>
            {draft.architecture===tracker.architecture&&<p>The tracker preset supports an editable handoff and accent color. Keep the preset scope and checks for browser verification. Custom architectures receive static checks only.</p>}
            <div className="blueprint">{(Object.keys(empty) as (keyof Blueprint)[]).map(key=>
              <label key={key}>{key==='summary'?'Handoff summary':key}
                <textarea aria-label={key==="summary"?"Handoff summary":key} maxLength={5000} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/>
              </label>)}</div>
            <details><summary>Optional custom web checks</summary>
              <p>To assign specific files, put one per line in scope, such as <code>@file index.html</code>. For dependencies, add another line such as <code>@file app.js after index.html</code>. Otherwise Jarvis plans the files.</p>
              <p>In checks, add up to 20 steps on separate lines. Use sample data and element IDs. Chrome runs these on the main page in a fresh session.</p>
              <pre>{'@browser fill #name Sample\n@browser click #save\n@browser reload\n@browser contains #list Sample'}</pre>
            </details>
            <p>Approval copies these fields into the project chat and writes six files in a new revision folder. Review them before authorizing development.</p>
            <div className="actions">
              <button className="send" disabled={!folder||!title.trim()||Object.values(draft).some(v=>!v.trim())}
                onClick={()=>run('Preparing documents',approve)}>{plan?'Approve amendment':'Approve plan'}</button>
              {plan&&<button onClick={()=>display(plan)}>Cancel amendment</button>}
            </div>
          </div>:plan&&<>
            <p>{title} · {plan.directory}</p>
            {Object.entries(plan.documents).map(([file,content])=><details key={file}>
              <summary>{file}</summary><pre>{content}</pre>
            </details>)}
            {plan.started?<p>Development authorized for v{plan.revision}. Close this dialog and open Activity to inspect the queue.</p>:<>
              <label><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> I reviewed these documents</label>
              <button className="send" disabled={!reviewed||disabled} onClick={()=>run('Verifying files',async()=>setPlan(await api.start(plan.project,plan.revision)))}>
                Start development</button>
            </>}
            <button onClick={()=>{setImpact('');setEditing(true)}}>Revise plan</button>
            <h3>Propose a change</h3>
            <textarea aria-label="Change request" maxLength={1000} value={idea} onChange={e=>{setIdea(e.target.value);setImpact('')}}/>
            <button disabled={!idea.trim()} onClick={()=>run('Checking impact',async()=>setImpact(await api.impact(idea)))}>Show impact</button>
            {impact&&<>
              <pre>{impact}</pre>
              <div className="actions">
                <button className="send" onClick={()=>{
                  setDraft({...plan.blueprint,scope:plan.blueprint.scope+'\n'+idea,
                    summary:plan.blueprint.summary+'\nProposed change: '+idea+'\nImpact estimate: '+impact})
                  setEditing(true)
                }}>Add to current plan</button>
                <button onClick={()=>decide(true)}>Save for later</button>
                <button onClick={()=>decide(false)}>Discard</button>
              </div>
            </>}
            {ideas.length>0&&<h3>Saved for later</h3>}
            {ideas.map(value=><button className="entry" key={value} onClick={()=>{setIdea(value);setImpact('')}}>{value}</button>)}
          </>}
        </fieldset>
        <div role="status">{pending||error}</div>
      </>}
    </dialog>
  </>
}
