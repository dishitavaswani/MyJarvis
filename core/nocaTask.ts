import type {Report,Transport} from './noca'

export const items=['Review draft','Check formatting','Archive notes'] as const
export type BoardTask={mode:'board',kind:'form',title:string}|{mode:'board',kind:'checklist',selected:string[]}

function requireBoard(ok:unknown):asserts ok{
  if(!ok)throw Error('Unexpected guest state')
}

export function planBoard(input:BoardTask){
  requireBoard(input?.mode==='board')
  if(input.kind==='form'){
    requireBoard(typeof input.title==='string'&&/^[A-Za-z0-9][A-Za-z0-9 .,!?_()-]{0,79}$/.test(input.title)
      &&input.title===input.title.trim())
    return {title:input.title,indices:[],detail:'Enter “'+input.title+'” and press Save locally.'}
  }
  requireBoard(input.kind==='checklist'&&Array.isArray(input.selected))
  const indices=items.map((_,i)=>i).filter(i=>input.selected.includes(items[i]))
  requireBoard(indices.length>0&&indices.length===input.selected.length)
  return {title:'',indices,detail:'Mark complete if unchecked — '+indices.map(i=>items[i]).join(', ')}
}

export async function runBoard(input:BoardTask,cancel:AbortSignal,send:Transport,
  approve:(detail:string)=>Promise<boolean>):Promise<Report>{
  const plan=planBoard(input)
  cancel.throwIfAborted()
  requireBoard(await approve(plan.detail))
  const signal=AbortSignal.any([cancel,AbortSignal.timeout(120000)])
  async function call(args:string[]){
    signal.throwIfAborted()
    const raw=await send([...args,'--output','json'],signal)
    signal.throwIfAborted()
    requireBoard(Buffer.byteLength(raw)<=262144)
    return JSON.parse(raw)
  }
  const target='jarvis-lite'
  const list=await call(['sandbox','list'])
  const matches=list.sandboxes.filter((s:{name:string})=>s.name===target)
  const box=matches[0]
  requireBoard(matches.length===1&&box.state==='ready'&&box.interface==='lite'&&box.linked_vm==='jarvis-lab')
  let session=''
  async function request(route:'windows'|'snapshot'|'action',payload?:object){
    const path='/accessibility/'+route,method=payload?'POST':'GET'
    const res=await call(['task','send',target,'--service','computer','--method',method,'--path',path,
      '--timeout','10',...(payload?['--json',JSON.stringify(payload)]:[])])
    requireBoard(res.status_code===200&&res.path===path&&res.method===method&&res.service==='computer'
      &&res.mutating===(route==='action')&&res.body?.ok===true&&!res.error&&!res.body.error
      &&typeof res.session_id==='string'&&res.session_id&&(!session||session===res.session_id))
    session=res.session_id
    return res.body.data
  }
  const name='Jarvis local board'
  const windows=await request('windows')
  const roots=windows.roots.filter((r:{title:string,provider:string})=>r.title===name&&r.provider==='linux_atspi')
  const root=roots[0]
  requireBoard(windows.truncated===false&&roots.length===1&&root.active===true&&root.app_name==='jarvis-board.py'
    &&root.kind==='window'&&typeof root.root_id==='string'&&root.root_id.startsWith('root_'))
  let instance=''
  async function observe(){
    const data=await request('snapshot',{scope:{type:'root',root_id:root.root_id}})
    const {header:h,outline:n,counts}=data.state
    requireBoard(data.retained===true&&h.root_id===root.root_id&&h.root_generation===root.root_generation
      &&h.lane==='semantic'&&h.state_id&&h.service_instance_id&&(!instance||instance===h.service_instance_id)
      &&counts.truncated_nodes===0&&n.length===8&&new Set(n.map((v:{ref:string})=>v.ref)).size===8)
    instance=h.service_instance_id
    const roles=['window','filler','text','button','label','checkbox','checkbox','checkbox']
    const names=[name,null,'Task title','Save locally',null,...items]
    for(let i=0;i<n.length;i++){
      const v=n[i]
      requireBoard(v.role===roles[i]&&(!names[i]||v.name?.value===names[i])&&v.protected===false
        &&v.enabled===true&&v.visible===true&&/^@e[0-9]+$/.test(v.ref)
        &&(!i||v.parent_ref===n[i===1?0:1].ref))
    }
    requireBoard(n[0].states.includes('active')&&n[2].text.status==='present'&&n[4].text.status==='present'
      &&typeof n[4].text.value==='string'&&/^(No task saved|Saved [A-Za-z0-9 .,!?_()-]{1,80})$/.test(n[4].text.value))
    for(const v of n.slice(5))requireBoard(Array.isArray(v.states)&&!v.states.includes('indeterminate'))
    return {id:h.state_id,n,title:n[2].text.value,status:n[4].text.value,
      checked:items.map((_,i)=>n[i+5].states.includes('checked'))}
  }
  let state=await observe()
  const initial=state
  const expected=[...state.checked]
  async function act(i:number,action:'press'|'set_text'){
    const control=state.n[i]
    requireBoard(control.actions.includes(action))
    await request('action',{state_id:state.id,action:{action,target:{ref:control.ref},
      ...(action==='set_text'?{text:plan.title}:{})}})
    state=await observe()
    requireBoard(expected.every((value,j)=>state.checked[j]===value))
  }
  const findings:Report['findings']=[]
  if(plan.title){
    requireBoard(state.title===''&&state.status!=='Saved '+plan.title)
    await act(2,'set_text')
    requireBoard(state.title===plan.title&&state.status===initial.status)
    await act(3,'press')
    requireBoard(state.title===''&&state.status==='Saved '+plan.title)
    findings.push({label:'Local save',value:'Verified'})
  }else{
    for(const i of plan.indices){
      const done=expected[i]
      if(!done){
        expected[i]=true
        await act(5+i,'press')
        requireBoard(state.title===initial.title&&state.status===initial.status)
      }
      findings.push({label:items[i],value:done?'Already complete':'Verified complete'})
    }
  }
  return {source:'Jarvis local board',findings}
}
