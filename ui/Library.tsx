import {useEffect,useRef,useState} from 'react'
import {BookOpen,FolderPlus,MessageSquarePlus,Search,X} from 'lucide-react'
import type {Fact,Project,Source} from '../desktop/preload'

const api=window.jarvis
type Panel='Search'|'Memory'|'New project'|'Save fact'|'Edit fact'|'Forget fact'|'Last activity'
type Props={
  thread?:number,threads?:{id:number,title:string}[],selectThread:(id:number|null)=>void,
  scope:number, projects:Project[], disabled:boolean,
  navigate:(id:number,source?:number)=>void,
  create:(name:string)=>void, reload:()=>void,
  selection?:{id:number,text:string}
}

export function Library({thread,threads,selectThread,scope,projects,disabled,navigate,create,reload,selection}:Props){
  const [panel,setPanel]=useState<Panel>('Search')
  const [input,setInput]=useState('')
  const [facts,setFacts]=useState<Fact[]>([])
  const [runs,setRuns]=useState<Awaited<ReturnType<typeof api.summaries>>>([])
  const [current,setCurrent]=useState<Fact>()
  const [matches,setMatches]=useState<(Source & {content:string,time:number})[]>([])
  const [error,setError]=useState('')
  const dialog=useRef<HTMLDialogElement>(null)
  const field=useRef<HTMLInputElement>(null)
  const main=scope===1
  function show(next:Panel,fact?:Fact){
    setError('')
    setPanel(next)
    setCurrent(fact)
    setInput(fact?.text??'')
    setMatches([])
    dialog.current?.showModal()
    if(next==='Memory')api.facts().then(setFacts).catch(()=>setError('Unable to load memory.'))
    if(next==='Last activity')api.summaries().then(setRuns).catch(()=>setError('Unable to load worker status.'))
  }
  useEffect(()=>{if(dialog.current?.open)field.current?.focus()},[panel])
  function close(){dialog.current?.close()}
  async function submit(){
    setError('')
    try{
      if(panel==='Search'){
        setMatches(await api.search(input))
        setError('Search complete')
        return
      }
      if(panel==='New project'){
        const name=input.trim()
        if(projects.some(p=>p.name.toLowerCase()===name.toLowerCase())){
          setError('Choose a unique project name.')
          return
        }
        close()
        create(name)
        return
      }
      if(panel==='Save fact')await api.remember(input,current?.source??null)
      else if(current){
        await api.revise(current.id,panel==='Forget fact'?null:input)
        reload()
      }
      show('Memory')
    }catch{setError('Unable to save this change. Check the entry and try again.')}
  }
  const suggested=selection?.text.match(/^(?:please )?(?:remember(?: that)? |my (?:favourite|favorite|preferred) |i prefer |call me )/i)
  const retiring=panel==='Edit fact'||panel==='Forget fact'
  return <>
    {selection?<>{suggested&&<small>Suggested memory · Review before saving</small>}<button className="saveFact" onClick={()=>show('Save fact',{id:0,text:selection.text.slice(0,400),source:selection.id})}>
      Save fact</button></>:<nav aria-label="Chat navigation">
      <select aria-label="Active chat" value={scope} disabled={disabled} onChange={e=>{
        const value=e.target.value
        if(value.startsWith('thread-'))selectThread(Number(value.slice(7)))
        else navigate(Number(value))
      }}>
        <option value={1}>{main&&threads&&threads.length>1?'Main chat #'+thread:'Main chat'}</option>
        {main&&threads&&threads.length>1&&<optgroup label="Other conversations">
          {threads.filter(t=>t.id!==thread).map(t=><option value={'thread-'+t.id} key={t.id}>
            #{t.id} · {t.title||'Untitled chat'}
          </option>)}
        </optgroup>}
        {projects.slice(1).map(p=><option value={p.id} key={p.id}>{p.name}</option>)}
      </select>
      {main&&<button disabled={disabled} title="Start a fresh conversation" onClick={()=>selectThread(null)}>
        <MessageSquarePlus/>New chat
      </button>}
      <button disabled={disabled} aria-label="New project" title="New project" onClick={()=>show('New project')}><FolderPlus/></button>
      <button disabled={disabled} aria-label="Search" title="Search" onClick={()=>show('Search')}><Search/></button>
      {main&&<>
        <button disabled={disabled} aria-label="Memory" title="Memory" onClick={()=>show('Memory')}><BookOpen/></button>
        <button disabled={disabled} onClick={()=>show('Last activity')}>Last activity</button>
      </>}
    </nav>}
    <dialog aria-label={panel} ref={dialog}>
      <div className="dialogTitle"><h2>{panel}</h2><button aria-label="Close" onClick={close}><X/></button></div>
      {panel==='Last activity'&&<>
        <p>Latest local work and chat activity</p>
        {projects.slice(1).map(p=><button className="entry" key={p.id} onClick={()=>{close();navigate(p.id,p.latest??undefined)}}>
          <b>{p.name}</b>{p.updated?new Date(p.updated).toLocaleString():'No recent messages'}
          {runs.filter(run=>run.project===p.id).map(run=><div key={run.revision}>
            {run.attention&&<b>Review needed · {run.attention}</b>}
            v{run.revision} · {run.state} · {run.passed}/{run.total} checked · {new Date(run.updated).toLocaleString()}
          </div>)}
          {p.excerpt&&<div>{p.excerpt}</div>}</button>)}
        {projects.length===1&&<p>Create a project to track its activity.</p>}
      </>}
      {panel==='Memory'&&<>
        <p>Only Main chat uses saved details. Forgetting a detail leaves the original chat readable.</p>
        <button className="send" onClick={()=>show('Save fact')}>Add fact</button>
        {facts.map(f=><div key={f.id} className="entry">{f.text}
          <div className="actions">
            {f.source&&<button onClick={()=>{close();navigate(1,f.source!)}}>Original message</button>}
            <button onClick={()=>show('Edit fact',f)}>Edit</button>
            <button onClick={()=>show('Forget fact',f)}>Forget</button>
          </div>
        </div>)}
      </>}
      {panel==='Search'&&<p>{main?'All conversations and projects':'This project only'} · Matching words, up to 40 results</p>}
      {panel==='New project'&&<p>Create a separate chat. Folder selection comes during plan review.</p>}
      {panel==='Save fact'&&<p>Review this detail before saving it locally. Sharing requires a separate choice in Storage.</p>}
      {retiring&&<p>For shared facts, edits and removals are queued for the next manual sync.</p>}
      {retiring&&<p>To prevent old wording and paraphrases from resurfacing, this removes all earlier messages across chats from search and automatic recall. You can still read them. Other saved facts remain active.</p>}
      {panel==='Forget fact'&&<div className="entry">{current?.text}</div>}
      {panel!=='Memory'&&panel!=='Last activity'&&<form onSubmit={e=>{e.preventDefault();void submit()}}>
        {panel!=='Forget fact'&&<input ref={field} aria-label={panel} value={input} onChange={e=>setInput(e.target.value)}
          maxLength={panel==='New project'?60:400} required/>}
        <button className="send" disabled={panel!=='Forget fact'&&!input.trim()}>
          {panel==='Forget fact'?'Confirm forget':panel==='Edit fact'?'Confirm edit':panel}</button>
      </form>}
      {error&&<p role="status">{error==='Search complete'?matches.length+' matches':error}</p>}
      {matches.map(m=><button key={m.id} className="entry" onClick={()=>{close();navigate(m.scope,m.id)}}>
        <b>{m.name} · {new Date(m.time).toLocaleString()}</b>{m.content.slice(0,200)}
      </button>)}
    </dialog>
  </>
}
