// The renderer selects a check. Only the main process builds controller requests.
const checks={
  computer:{path:'/accessibility/windows',label:'Desktop windows'},
  browser:{path:'/session/count',label:'Browser sessions'},
  terminal:{path:'/command/working-directory',label:'Working directory'}
} as const
type Service=keyof typeof checks
export type Inspection={mode:'demo'|'live',target:string,check:Service|'all',explain:boolean}
export type Finding={label:string,value:string}
export type Report={source:string,findings:Finding[],explanation?:string}
export type Transport=(args:string[],signal:AbortSignal)=>Promise<string>

export function planInspection(input:Inspection){
  if(!input||!['demo','live'].includes(input.mode)||typeof input.explain!=='boolean'||
    typeof input.target!=='string'||!/^[a-z0-9][a-z0-9-]{0,62}$/.test(input.target)||
    typeof input.check!=='string'||(input.check!=='all'&&!Object.hasOwn(checks,input.check)))
    throw Error('Invalid NOCA inspection')
  const list:Service[]=input.check==='all'?['computer','browser','terminal']:[input.check]
  return list.map(service=>({
    service,label:checks[service].label,
    args:['task','send',input.target,'--service',service,'--method','GET','--path',checks[service].path,
      '--timeout','10','--output','json']
  }))
}

function parse(service:Service,raw:string){
  if(Buffer.byteLength(raw)>262144)throw Error('Response too large')
  const result=JSON.parse(raw)
  const direct=Object.hasOwn(result??{},'status_code')
  if(direct&&(result.method!=='GET'||result.service!==service||result.path!==checks[service].path||
    result.mutating!==false||result.data!==undefined))throw Error('Unexpected NOCA route')
  const data=direct?result:result?.data
  if(result?.error||result?.ok===false||result?.success===false||!Number.isInteger(data?.status_code)||
    data.status_code<200||data.status_code>=300)throw Error('Controller did not succeed')
  const body=data.body
  if(body?.ok===false||body?.error||body?.success===false)throw Error('Service failed')
  if(service==='computer'){
    if(body?.data?.truncated===true)throw Error('Incomplete desktop list')
    const rows=direct?body?.data?.roots:Array.isArray(body)?body:body?.windows??body?.roots
    if(Array.isArray(rows)&&rows.every(row=>row&&typeof row==='object'&&!Array.isArray(row)))
      return {value:String(rows.length),metric:rows.length}
  }
  if(service==='browser'){
    const count=direct?body?.active_sessions:body?.count??body
    if(Number.isSafeInteger(count)&&count>=0)return {value:String(count),metric:count}
  }
  if(service==='terminal'){
    const path=body?.working_directory??body?.cwd??body
    if(typeof path==='string'&&path.startsWith('/')&&path.length<=512&&
      !/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(path))
      return {value:path,metric:'available'}
  }
  throw Error('Unknown controller response')
}

const samples={computer:{windows:[{title:'Editor'},{title:'Browser'}]},browser:{count:1},
  terminal:{working_directory:'/home/demo/project'}}

// Ollama chooses the phrasing. Only validated controller data supplies facts.
function describe(metrics:Record<string,string|number>,demo:boolean,choice:string){
  const counts:string[]=[]
  function count(n:number,noun:string,plural=noun+'s'){
    return (n===0?'no':String(n))+' '+(n===1?noun:plural)
  }
  if(typeof metrics.computer==='number')counts.push(demo?count(metrics.computer,'visible window'):
    count(metrics.computer,'accessibility entry','accessibility entries'))
  if(typeof metrics.browser==='number')counts.push(count(metrics.browser,'registered browser session'))
  const lines:string[]=[]
  if(counts.length){
    const subject=demo?'The simulated desktop':'The desktop'
    lines.push(subject+(choice==='B'?' shows ':' has ')+counts.join(' and ')+'.')
  }
  if(metrics.terminal==='available'){
    const subject=demo&&!counts.length?'The simulation':'The workspace'
    lines.push(choice==='B'?subject+' reported its working directory.':
      'The working directory is listed above'+(demo&&!counts.length?' for this simulation':'')+'.')
  }
  return lines.join(' ')
}

export async function inspect(input:Inspection,signal:AbortSignal,send:Transport,
  explain:(summary:string,signal:AbortSignal)=>Promise<string>):Promise<Report>{
  const plan=planInspection(input)
  const findings:Finding[]=[]
  const metrics:Record<string,string|number>={}
  for(const {service,label,args} of plan){
    signal.throwIfAborted()
    const raw=input.mode==='demo'?JSON.stringify({data:{status_code:200,body:samples[service]}}):await send(args,signal)
    signal.throwIfAborted()
    const {value,metric}=parse(service,raw)
    findings.push({label:input.mode==='live'&&service==='computer'?'Desktop accessibility entries':label,value})
    metrics[service]=metric
  }
  const report:Report={source:input.mode==='demo'?'Simulation':input.target,findings}
  if(input.explain){
    let choice=''
    try{choice=(await explain(JSON.stringify(metrics),signal)).trim()}
    catch{signal.throwIfAborted()}
    signal.throwIfAborted()
    const fallback=choice!=='A'&&choice!=='B'
    report.explanation=(fallback?'Local summary: ':'')+describe(metrics,input.mode==='demo',choice)
  }
  return report
}
