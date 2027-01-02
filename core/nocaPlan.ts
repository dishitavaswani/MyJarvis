import {items,planBoard,type BoardTask} from './nocaTask'

// The model proposes data only. It never sees a guest response or chooses a route.
export async function proposeBoard(text:string,generate:(prompt:string)=>Promise<string>):Promise<BoardTask>{
  if(typeof text!=='string'||!text.trim()||text.length>300||/[\x00-\x1f\x7f]/.test(text))
    throw Error('Invalid request')
  if(/\b(not|never|except|skip|leave|uncheck|without|don['’]t)\b/i.test(text))
    throw Error('Please request one positive action')
  const raw=await generate(text.trim())
  if(raw.length>1024)throw Error('Plan too large')
  const data=JSON.parse(raw)
  const invalid=()=>{throw Error('Unsupported task')}
  if(!data||Object.keys(data).length!==2)return invalid()
  let task:BoardTask
  if(data.kind==='form'&&typeof data.title==='string'&&text.includes(data.title)){
    task={mode:'board',kind:'form',title:data.title}
  }else if(data.kind==='checklist'&&Array.isArray(data.selected)){
    task={mode:'board',kind:'checklist',selected:data.selected}
  }else return invalid()
  planBoard(task)
  return task
}

export const boardInstructions=[
  'Translate one local board request to JSON. Return only one of these shapes.',
  'To add or save a task return {"kind":"form","title":"exact title copied verbatim from request"}. Preserve case, omit surrounding quotes.',
  'To complete existing checklist items return {"kind":"checklist","selected":["Review draft"]}.',
  'Allowed checklist labels: '+items.join(', ')+'. Select only explicitly requested items. Use exact label spelling.',
  'Return {} for ambiguous requests, negations, combined form and checklist tasks, unsupported operations or external actions.',
].join(' ')
