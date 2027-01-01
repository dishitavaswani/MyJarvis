import {prefix,inspectColibri,completeColibri} from './colibri'
import {freemem} from 'node:os'
import {DatabaseSync} from 'node:sqlite'

const api='http://127.0.0.1:11434/api/'
const gib=2**30
type Probe='chat'|'plan'|'code'
type Job=Probe|'fact'|'quick'|'deep'
const fast='qwen3.5:2b',general='qwen3.5:4b',coder='qwen2.5-coder:7b',planner='qwen3:30b-a3b'
const probeFor:Record<Job,Probe>={fact:'chat',quick:'chat',chat:'chat',plan:'plan',deep:'plan',code:'code'}
const preferred:Record<Job,string>={fact:fast,quick:fast,chat:general,plan:general,deep:planner,code:coder}

// Leave space for the reply and chat formatting. Keep the usual warm model
// allocation stable unless memory is tight or a large code request needs more.
export function contextFor(job:Job,bytes:number,free=freemem()){
  if(job==='quick'&&bytes<=512)return 1024
  if(job==='chat'&&bytes<=1200&&free<6*gib)return 2048
  if(job==='code'&&bytes>3500&&free>=8*gib)return 8192
  return 4096
}

export function chatJob(question:string,spoken=false):Job{
  const text=question.trim()
  if(/^(?:(?:hey|hi|hello|good (?:morning|afternoon|evening|night)|thanks|thank you|bye|goodbye|how are you|are you there|tell me a joke|what['’]s up)(?:,? jarvis)?|jarvis)[.!? ]*$/i.test(text))return 'quick'
  if(/\b(architecture|system design|dependency (?:graph|tree)|migration strategy|distributed systems?|complex plan)\b/i.test(text))return 'deep'
  if(/```|\b(debug|refactor|stack trace|traceback|code review|review (?:this |my )?code|fix (?:this |my )?(?:bug|code)|write (?:a |an )?(?:python|typescript|javascript|function|sql query|script)|python|typescript|javascript|unit tests?)\b/i.test(text))return 'code'
  // Only explicit, self-contained lookups can skip the conversation history.
  if(spoken&&text.length<=80&&
    /^(?:(?:what is|what's|which is) (?:the )?(?:capital|chemical symbol|currency|largest ocean|tallest mountain|smallest planet)|who wrote|how many (?:minutes|seconds|hours|days) are (?:there )?in)\b[a-z0-9 '’-]*[?.]?$/i.test(text)&&
    !/\b(it|its|this|that|those|them|my|our|your|his|her|their|same|again|previous|last|and|or|if|but|compare|project|country|book|one)\b/i.test(text)&&
    !/\b(?:of|for|in|wrote|capital|currency|symbol)[?.]?$/i.test(text))return 'fact'
  return text.length>800||/\b(brainstorm|plan|tradeoffs|compare)\b/i.test(text)?'plan':'chat'
}

// Accept only complete, unambiguous expressions. Never evaluate user-supplied code.
export function calculate(question:string,previous=''){
  const text=question.trim().replace(/^(?:what is|what['’]s|calculate)\s+/i,'').replace(/[?!.]$/,'').trim()
  const math=/^(-?\d{1,7})\s*([+\-*/×÷])\s*(-?\d{1,7})$/.exec(text)
  if(math){
    const a=Number(math[1]),b=Number(math[3])
    switch(math[2]){
      case '+':return String(a+b)
      case '-':return String(a-b)
      case '*':case '×':return String(a*b)
      default:return b===0?'Division by zero is undefined.':String(a/b)
    }
  }
  const offset=/^([01]\d|2[0-3]):([0-5]\d)\s*(plus|minus|\+|-)\s*(\d{1,3})\s*(minutes?|mins?|hours?|hrs?)$/i.exec(text)
  const follow=/^(?:actually[ ,]+)?(?:push|move) it (back|later|earlier) (?:by )?(\d{1,3}) (minutes?|mins?|hours?|hrs?)(?:[.,] (?:reply|respond|answer) (?:with )?(?:just |only )?(?:the )?(?:new )?time(?: in hh:mm)?)?$/i.exec(text)
  const clocks=previous.match(/\b(?:[01]\d|2[0-3]):[0-5]\d\b/g)
  if(!offset&&!(follow&&clocks?.length===1&&!/\b[ap]m\b/i.test(previous)))return
  const [h,m,sign,n,unit]=offset?offset.slice(1):[...clocks![0].split(':'),...follow!.slice(1)]
  const total=Number(h)*60+Number(m)+Number(n)*(/^h/i.test(unit)?60:1)*(/^(minus|-|earlier)$/i.test(sign)?-1:1)
  const day=Math.floor(total/1440),minutes=total-day*1440
  const time=[Math.floor(minutes/60),minutes%60].map(v=>String(v).padStart(2,'0')).join(':')
  const result=time+(day?' ('+(day>0?'+':'')+day+'d)':'')
  return follow&&!/\b(reply|respond|answer)\b/i.test(text)?result+'. No event was changed.':result
}
type Model={expires_at?:string,name:string,digest:string,size:number,capabilities?:string[],remote_model?:string,remote_host?:string,context_length?:number}
type Stats={successes:number,failures:number,latency:number,passed:number|null}
const probes={
  chat:['Reply with only the number of minutes in two hours.',/^120[.!]?$/],
  plan:['Return just a JSON array of these words ordered by dependency: launch, design, build. Design comes first. Launch requires build.',/^\[\s*"design"\s*,\s*"build"\s*,\s*"launch"\s*\]$/],
  code:['Correct this JavaScript line so it adds x and y. Output only the corrected line without markdown: return x - y;',/^return\s+x\s*\+\s*y;?$/]
} as const

export function eligible(m:Model,job:Job,free:number,resident:number){
  return Boolean(m.digest&&m.size>0&&!m.remote_model&&!m.remote_host&&
    /^[a-z0-9][a-z0-9_.:/-]*$/i.test(m.name)&&!m.name.includes('..')&&!/cloud/i.test(m.name)&&
    (!m.capabilities||m.capabilities.includes('completion'))&&
    (!m.context_length||m.context_length>=(job==='code'?8192:4096))&&
    free>=3*gib+Math.max(0,m.size*1.18-resident))
}

export function score(model:Model,job:Job,stats:Stats){
  const specialized=/coder|codegen|starcode/i.test(model.name)
  const suitability=job==='code'?(specialized?30:0):(specialized?-20:10)
  const size=model.size/gib
  const capacity=job==='chat'?-size*2:Math.min(size,14)
  const reliability=20*(stats.successes-stats.failures)/(stats.successes+stats.failures+2)
  const quality=stats.passed===null?0:stats.passed?25:-45
  const fit=model.name===preferred[job]?80:model.name===general?36:0
  return fit+suitability+capacity+reliability+quality-Math.min(15,stats.latency/1500)
}

async function inventory(path:string):Promise<Model[]>{
  const response=await fetch(api+path,{signal:AbortSignal.timeout(4000),redirect:'error'})
  if(!response.ok)throw Error('Local model inventory unavailable')
  return (await response.json()).models
}

export async function chatCompletion(model:string,body:object,signal=AbortSignal.timeout(180000),progress?:(text:string)=>void){
  if(model.startsWith(prefix))return completeColibri(model,body,signal,progress)
  const response=await fetch(api+'chat',{method:'POST',redirect:'error',signal,
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...body,model,think:false,stream:!!progress,keep_alive:model===fast?'10m':model===planner?'30s':progress?'5m':'2m'})})
  if(!response.ok)throw Error('Local generation failed')
  if(progress&&response.body&&!response.headers.get('content-type')?.startsWith('application/json')){
    const reader=response.body.getReader()
    const decoder=new TextDecoder()
    let pending='',answer=''
    try{
      while(true){
        const {value,done}=await reader.read()
        signal.throwIfAborted()
        pending+=decoder.decode(value,{stream:!done})
        const lines=pending.split('\n')
        pending=done?'':lines.pop()!
        for(const line of lines){
          if(!line.trim())continue
          const part=JSON.parse(line)
          if(part.error)throw Error('Stream failed')
          if(part.message?.content){
            answer+=part.message.content
            progress(answer)
          }
          if(part.done&&answer.trim())return answer.trim()
        }
        if(done)throw Error('Incomplete reply')
      }
    }finally{await reader.cancel().catch(()=>{})}
  }
  const answer=(await response.json()).message?.content
  if(typeof answer!=='string'||!answer.trim())throw Error('Empty local response')
  return answer.trim() as string
}

export class Router{
  private db?:DatabaseSync
  private queue=Promise.resolve()
  last=''
  summary=''
  init(path:string){
    this.db=new DatabaseSync(path)
    this.db.exec(`CREATE TABLE IF NOT EXISTS measures(digest TEXT,job TEXT,successes INTEGER,
      failures INTEGER,latency REAL,passed INTEGER,PRIMARY KEY(digest,job))`)
  }
  private stats(model:Model,job:Job):Stats{
    const row=this.db?.prepare('SELECT * FROM measures WHERE digest=? AND job=?').get(model.digest,job)
    return row as Stats??{successes:0,failures:0,latency:0,passed:null}
  }
  private record(model:Model,job:Job,start:number,ok:boolean,probe=false){
    const previous=this.stats(model,job)
    const elapsed=Date.now()-start
    const latency=previous.latency?previous.latency*0.75+elapsed*0.25:elapsed
    this.db?.prepare('INSERT OR REPLACE INTO measures VALUES(?,?,?,?,?,?)').run(
      model.digest,job,previous.successes+Number(ok),previous.failures+Number(!ok),
      latency,probe?Number(ok):previous.passed)
    return elapsed
  }
  private active?:Awaited<ReturnType<typeof inspectColibri>>
  private approvedJobs=new Set<Probe>()
  private scanned?:string
  private generation=0
  colibri(action:string){
    if(action==='disable'){
      this.generation++
      this.scanned=undefined
      this.active=undefined
      return Promise.resolve({message:'Colibri off',ready:false,enabled:false})
    }
    const generation=this.generation
    return this.serial(async()=>{
      const state=(message:string)=>({message,ready:!!this.scanned,enabled:!!this.active})
      if(action==='status'){this.scanned=undefined;return state(this.active?this.active.name+' enabled for '+[...this.approvedJobs].join(', '):'Colibri off')}
      const expected=this.scanned
      this.scanned=undefined
      if(this.active||generation!==this.generation)return state(this.active?.name??'Colibri off')
      const model=await inspectColibri().catch(()=>undefined)
      if(!model||generation!==this.generation)return state('No compatible Colibri chat model at 127.0.0.1:8000.')
      if(action==='scan'){
        this.scanned=model.digest
        return state(model.name+' ('+model.context_length+' context)')
      }
      if(action!=='enable'||expected!==model.digest)return state('Check Colibri again before enabling.')
      const results:string[]=[]
      this.approvedJobs.clear()
      for(const job of ['plan','code'] as const){
        if(job==='code'&&model.context_length<8192){results.push('code skipped (needs 8192 context)');break}
        if(generation!==this.generation||freemem()<4*gib||
          (await inspectColibri().catch(()=>undefined))?.digest!==expected)return state('Check Colibri and free RAM.')
        const result=await this.probe(model,job)
        const slow=this.stats(model,job).latency>60000
        results.push(job+' '+result+(slow?' (too slow)':''))
        if(result.startsWith('passed')&&!slow)this.approvedJobs.add(job)
      }
      if(this.approvedJobs.size&&generation===this.generation)this.active=model
      return state(model.name+' '+results.join(', ')+(this.active?' (enabled)':' (off)'))
    })
  }
  private async candidate(job:Job,complex:boolean){
    const model=this.active
    if(!model||job==='chat'||job==='quick'||job==='fact'||(job==='code'&&(!complex||model.context_length<8192)))return
    if(!this.approvedJobs.has(probeFor[job])||freemem()<4*gib)return
    const current=await inspectColibri().catch(()=>undefined)
    if(this.active!==model)return
    if(current?.digest===model.digest)return model
    this.active=undefined
  }
  private async order(job:Job,benchmark=false,complex=false){
    const extra=benchmark?undefined:await this.candidate(job,complex)
    if(extra)return [extra]
    const [models,loaded]=await Promise.all([inventory('tags'),inventory('ps')])
    const free=freemem()
    return models.filter(m=>eligible(m,job,free,loaded.find(l=>l.digest===m.digest)?.size??0))
      .filter(m=>benchmark||(
        (job==='deep'||(m.name!==planner&&m.size<12*gib))&&
        (job==='quick'||m.name!==fast||(job==='fact'&&loaded.some(l=>l.digest===m.digest)))&&this.stats(m,probeFor[job]).passed!==0))
      .sort((a,b)=>score(b,job,this.stats(b,job))-score(a,job,this.stats(a,job)))
  }
  private listening?:AbortSignal
  private managed?:{digest:string,expiry:string}
  private async rememberChat(signal:AbortSignal,digest:string){
    this.managed=undefined
    const current=(await inventory('ps')).find(m=>m.name===general&&m.digest===digest)
    if(signal.aborted||!current?.expires_at)return
    const remaining=Date.parse(current.expires_at)-Date.now()
    if(remaining>0&&remaining<=610000)this.managed={digest,expiry:current.expires_at}
  }
  listenForChat(signal:AbortSignal,canWarm:()=>boolean){
    if(signal.aborted)return
    this.listening=signal
    let timer:NodeJS.Timeout|undefined
    signal.addEventListener('abort',()=>{
      clearTimeout(timer)
      if(this.listening===signal){this.listening=undefined;this.managed=undefined}
    },{once:true})
    const check=async()=>{
      if(signal.aborted)return
      const limit=AbortSignal.any([signal,AbortSignal.timeout(12000)])
      try{
        await this.serial(()=>this.warmChat(limit,freemem,canWarm),limit)
      }catch{
        // A stopped or unavailable local service must not prevent on-demand chat.
      }
      if(!signal.aborted)timer=setTimeout(check,12000)
    }
    void check()
  }
  async prepareAfterUnlock(signal:AbortSignal,allowed:()=>boolean){
    const attempt=()=>this.serial(async()=>{
      if(allowed())await this.warmChat(signal,freemem,allowed)
    },signal)
    try{await attempt()}
    catch{
      // Retry once without blocking foreground work while Ollama resumes.
      if(signal.aborted)return
      await new Promise(resolve=>setTimeout(resolve,2000))
      if(!signal.aborted&&allowed())await attempt()
    }
  }
  async warmChat(signal:AbortSignal,available=freemem,canWarm=()=>true){
    if(signal.aborted)return
    if(!this.managed&&(available()<5*gib||!canWarm()))return
    const loaded=await inventory('ps')
    if(signal.aborted)return
    const current=loaded.find(m=>m.name===general)
    if(!current||current.digest!==this.managed?.digest||current.expires_at!==this.managed?.expiry)
      this.managed=undefined
    const release=available()<5*gib
    if(release){
      // An external client may have claimed a previously idle runner.
      if(!this.managed||!current||Date.parse(this.managed.expiry)<=Date.now())return
    }else{
      if(!canWarm())return
      if(current){
        const remaining=Date.parse(current.expires_at??'')-Date.now()
        if(!(remaining>0&&remaining<=60000)||current.context_length!==4096)return
      }else if(loaded.length||available()<8*gib)return
    }
    const model=(await inventory('tags')).find(m=>m.name===general)
    if(signal.aborted||!model||model.remote_model||model.remote_host||
      (current&&model.digest!==current.digest))return
    if(release){
      const latest=(await inventory('ps')).find(m=>m.name===general)
      if(signal.aborted||!latest||latest.digest!==model.digest||!this.managed||
        latest.expires_at!==this.managed.expiry||available()>=5*gib)return
    }else{
      const free=available()
      if(free<5*gib||!eligible(model,'chat',current?free:free-3*gib,current?.size??0)||
        this.stats(model,'chat').passed===0||!canWarm())return
    }
    const response=await fetch(api+'generate',{method:'POST',redirect:'error',signal,
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model:general,prompt:'',stream:false,keep_alive:release?0:'10m',
        options:release?undefined:{num_ctx:4096}})})
    if(!response.ok)throw Error('Local model maintenance unavailable')
    await response.json()
    if(release)this.managed=undefined
    else if(!signal.aborted)await this.rememberChat(signal,model.digest)
  }
  async status(){
    const options=await this.order('chat',true)
    return options.find(m=>m.name===this.last)?.name??options[0]?.name??''
  }
  private serial<T>(work:()=>Promise<T>,signal?:AbortSignal){
    // Cancel the waiting caller immediately without freeing another worker's slot.
    let cancel:()=>void
    const next=this.queue.then(()=>{
      signal?.removeEventListener('abort',cancel)
      signal?.throwIfAborted()
      return work()
    })
    this.queue=next.then(()=>{},()=>{})
    if(!signal)return next
    return new Promise<T>((resolve,reject)=>{
      cancel=()=>reject(signal.reason)
      next.then(resolve,reject)
      if(signal.aborted)cancel()
      else signal.addEventListener('abort',cancel,{once:true})
    })
  }
  private async probe(model:Model,job:Job,signal?:AbortSignal){
    const [prompt,pattern]=probes[probeFor[job]]
    const start=Date.now()
    try{
      const text=await chatCompletion(model.name,{messages:[{role:'user',content:prompt}],
        options:{temperature:0,num_ctx:4096,num_predict:64}},signal)
      signal?.throwIfAborted()
      const passed=pattern.test(text)
      const ms=this.record(model,job,start,passed,true)
      return (passed?'passed':'failed')+' · '+ms+' ms'
    }catch{
      signal?.throwIfAborted()
      this.record(model,job,start,false,true)
      return 'unavailable'
    }
  }
  run<T>(job:Job,work:(model:string)=>Promise<T>,signal?:AbortSignal,complex=false){
    return this.serial(async()=>{
      signal?.throwIfAborted()
      const tried=new Set<string>()
      for(let attempt=0;attempt<2;attempt++){
        const model=(await this.order(job,false,complex)).find(m=>!tried.has(m.digest))
        if(!model)break
        tried.add(model.digest)
        signal?.throwIfAborted()
        if(![fast,general,coder,planner].includes(model.name)&&this.stats(model,probeFor[job]).passed===null){
          const result=await this.probe(model,probeFor[job],signal)
          if(!result.startsWith('passed'))continue
        }
        signal?.throwIfAborted()
        const start=Date.now()
        try{
          const result=await work(model.name)
          signal?.throwIfAborted()
          const ms=this.record(model,job,start,true)
          if(model===this.active&&ms>90000)this.active=undefined
          if(model.name===general&&this.listening&&!this.listening.aborted){
            void this.rememberChat(this.listening,model.digest).catch(()=>{})
          }
          this.last=model.name
          this.summary=model.name+' · '+job+' · '+ms+' ms'+(attempt?' · retry':'')
          return result
        }catch(error){
          if(signal?.aborted)throw error
          if(model===this.active)this.active=undefined
          this.record(model,job,start,false)
          this.summary=model.name+' · '+job+' · failed'
        }
      }
      throw Error('No suitable local response. Check Ollama, installed models and free RAM.')
    },signal)
  }
  compareChat(){
    return this.serial(async()=>{
      const lines:string[]=[]
      for(const name of ['qwen3.5:2b','qwen3.5:4b']){
        const model=(await this.order('chat',true)).find(m=>m.name===name)
        if(!model){lines.push(name+' · missing or insufficient memory');continue}
        const times:number[]=[]
        let passed=0
        for(let i=0;i<4;i++){
          const start=Date.now()
          try{
            const text=await chatCompletion(name,{messages:[{role:'user',content:probes.chat[0]}],
              options:{temperature:0,num_ctx:4096,num_predict:64}})
            if(i){
              times.push(Date.now()-start)
              if(probes.chat[1].test(text))passed++
            }
          }catch{break}
        }
        lines.push(name+' · '+(times.length===3?passed+'/3 correct · median '+times.sort((a,b)=>a-b)[1]+' ms':'unavailable'))
      }
      return lines
    })
  }
  async benchmark(){
    const results:string[]=[]
    const models=await inventory('tags')
    for(const model of models){
      for(const job of Object.keys(probes) as Probe[]){
        const line=await this.serial(async()=>{
          const allowed=(await this.order(job,true)).some(m=>m.digest===model.digest&&m.name===model.name)
          if(!allowed)return model.name+' · '+job+' · skipped (memory or capability)'
          return model.name+' · '+job+' · '+await this.probe(model,job)
        })
        results.push(line)
      }
    }
    return results
  }
}
export const router=new Router()
