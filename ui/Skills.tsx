import {useState,useRef} from 'react'
import type {Skill,SkillRequest} from '../core/skills'

export function Skills({scope,idle}:{scope:number,idle:boolean}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [open,setOpen]=useState(false)
  const [items,setItems]=useState<Skill[]>([])
  const [name,setName]=useState('')
  const [description,setDescription]=useState('')
  const [body,setBody]=useState('')
  const [url,setUrl]=useState('')
  const [recent,setRecent]=useState(false)
  const [pending,setPending]=useState('')
  const [error,setError]=useState('')
  const [selected,setSelected]=useState<number>()
  const [sample,setSample]=useState('')
  const [review,setReview]=useState(false)
  const skill=items.find(item=>item.id===selected)
  function select(id?:number){
    setSelected(id)
    setSample('')
    setReview(false)
    setError('')
  }
  async function run(label:string,work:()=>Promise<void>){
    setPending(label)
    setError('')
    try{await work()}catch(e){
      setError(String(e).split('Error: ').pop()?.slice(0,200)||'Unable to complete this action.')
    }finally{setPending('')}
  }
  function manage(request:SkillRequest){
    void run(request.action==='test'?'Testing locally…':'Updating…',async()=>{
      const {items,preview}=await window.jarvis.skills(scope,request)
      setItems(items)
      if(request.action==='save'||request.action==='import'||request.action==='list'){
        select(items[0]?.id)
        if(request.action!=='list'){
          setBody('');setUrl('');setName('');setDescription('');setRecent(false)
        }
      }else{
        setReview(false)
        setSample(preview)
      }
    })
  }
  const disabled=!!pending||!idle
  return <>
    <button onClick={()=>{setOpen(true);dialog.current?.showModal();manage({action:'list'})}}>Skills</button>
    <dialog ref={dialog} className="planner skills" aria-label="Skills" onCancel={e=>{if(pending)e.preventDefault()}} onClose={()=>setOpen(false)}>
      {open&&<>
        <div className="dialogTitle"><h2>Skills for this chat</h2><button disabled={!!pending} onClick={()=>dialog.current?.close()}>Close</button></div>
        <p>Type <code>/name your message</code> in this chat to use an active skill. Replies are saved in chat history.</p>
        <p>Text only · No scripts, files, accounts, network tools, saved facts or other chats.</p>
        {error&&<p role="alert">{error}</p>}
        {pending&&<p aria-live="polite">{pending}</p>}
        <div className="blueprint">
          <fieldset disabled={disabled}>
            <legend>New skill or version</legend>
            <label>Command name<input value={name} maxLength={40} placeholder="proofread" onChange={e=>setName(e.target.value)}/></label>
            <label>Describe a skill or request a revision<textarea maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)}/></label>
            <button disabled={!description.trim()} onClick={()=>void run('Drafting with Ollama…',async()=>{
              setBody(await window.jarvis.authorSkill(scope,description,body))
              setDescription('')
            })}>Draft with Jarvis</button>
            <label>Instructions<textarea aria-label="Instructions" maxLength={12000} value={body} onChange={e=>setBody(e.target.value)}/></label>
            <label className="permission"><input type="checkbox" checked={recent} onChange={e=>setRecent(e.target.checked)}/> Request recent messages from this chat</label>
            <button disabled={!name||!body.trim()} onClick={()=>manage({action:'save',name,body,recent})}>Save inactive version</button>
            <hr/>
            <label>Public GitHub file URL<input type="text" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://github.com/owner/repo/blob/main/SKILL.md"/></label>
            <p>Download only this Markdown file using the name and permission above. No linked files or dependencies.</p>
            <button disabled={!name||!url} onClick={()=>manage({action:'import',name,url,recent})}>Import for review</button>
          </fieldset>
          <section>
            {!!items.length&&<label>Version<select value={selected} disabled={!!pending} onChange={e=>select(Number(e.target.value))}>
              {items.map(item=><option key={item.id} value={item.id}>/{item.name} · v{item.version} · {item.active?'Active':'Inactive'}</option>)}
            </select></label>}
            {!skill?<p>No saved skills in this chat yet.</p>:<>
              <p>{skill.source}</p>
              <details><summary>Source digest</summary><code>{skill.digest}</code></details>
              <pre className="entry">{skill.body}</pre>
              {skill.source!=='Local draft'&&<p>Review all instructions above. Tool requests and linked resources cannot grant access.</p>}
              <b>Access on each use</b>
              <p>{skill.recent?'Your request and up to four recent messages in this chat, 400 characters each.':'Only the message after the command.'}</p>
              <div className="actions">
                <button disabled={disabled} onClick={()=>{setName(skill.name);setBody(skill.body);setRecent(!!skill.recent);setDescription('')}}>Copy to draft</button>
                {skill.active?<button disabled={!!pending} onClick={()=>manage({action:'revoke',id:skill.id})}>Revoke access</button>:<>
                  <button disabled={disabled} onClick={()=>manage({action:'test',id:skill.id})}>Test in isolation</button>
                </>}
              </div>
              {sample&&<><p>Sample reply · Synthetic input only</p><pre className="entry">{sample}</pre></>}
              {!skill.active&&!!skill.tested&&<>
                <label className="permission"><input type="checkbox" checked={review} onChange={e=>setReview(e.target.checked)}/> I reviewed this version and its access. Activation replaces the active version of this command.</label>
                <button className="send" disabled={disabled||!review} onClick={()=>manage({action:'approve',id:skill.id})}>Approve and activate</button>
              </>}
            </>}
          </section>
        </div>
      </>}
    </dialog>
  </>
}
