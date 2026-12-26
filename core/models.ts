import {freemem} from 'node:os'
import {DatabaseSync} from 'node:sqlite'

const api='http://127.0.0.1:11434/api/'
const gib=2**30
type Job='chat'|'plan'|'code'
type Model={name:string,digest:string,size:number,capabilities?:string[],remote_model?:string,remote_host?:string,context_length?:number}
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
  const coder=/coder|codegen|starcode/i.test(model.name)
  const suitability=job==='code'?(coder?30:0):(coder?-20:10)
  const size=model.size/gib
  const capacity=job==='chat'?-size*2:Math.min(size,14)
  const reliability=20*(stats.successes-stats.failures)/(stats.successes+stats.failures+2)
  const quality=stats.passed===null?0:stats.passed?25:-45
  return suitability+capacity+reliability+quality-Math.min(15,stats.latency/1500)
}

async function inventory(path:string):Promise<Model[]>{
  const response=await fetch(api+path,{signal:AbortSignal.timeout(4000),redirect:'error'})
  if(!response.ok)throw Error('Local model inventory unavailable')
  return (await response.json()).models
}

export async function chatCompletion(model:string,body:object,signal=AbortSignal.timeout(180000),progress?:(text:string)=>void){
  const response=await fetch(api+'chat',{method:'POST',redirect:'error',signal,
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...body,model,think:false,stream:!!progress,keep_alive:progress?'5m':'2m'})})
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
  private async order(job:Job){
    const [models,loaded]=await Promise.all([inventory('tags'),inventory('ps')])
    const free=freemem()
    return models.filter(m=>eligible(m,job,free,loaded.find(l=>l.digest===m.digest)?.size??0))
      .sort((a,b)=>score(b,job,this.stats(b,job))-score(a,job,this.stats(a,job)))
  }
  async status(){
    const options=await this.order('chat')
    return options.find(m=>m.name===this.last)?.name??options[0]?.name??''
  }
  private serial<T>(work:()=>Promise<T>){
    const next=this.queue.then(work)
    this.queue=next.then(()=>{},()=>{})
    return next
  }
  private async probe(model:Model,job:Job){
    const [prompt,pattern]=probes[job]
    const start=Date.now()
    try{
      const text=await chatCompletion(model.name,{messages:[{role:'user',content:prompt}],
        options:{temperature:0,num_ctx:4096,num_predict:64}})
      const passed=pattern.test(text)
      const ms=this.record(model,job,start,passed,true)
      return (passed?'passed':'failed')+' · '+ms+' ms'
    }catch{
      this.record(model,job,start,false,true)
      return 'unavailable'
    }
  }
  run<T>(job:Job,work:(model:string)=>Promise<T>,signal?:AbortSignal){
    return this.serial(async()=>{
      signal?.throwIfAborted()
      const tried=new Set<string>()
      for(let attempt=0;attempt<2;attempt++){
        let model=(await this.order(job)).find(m=>!tried.has(m.digest))
        if(!model)break
        // Phase 1 established the original local models. Probe a newly selected model before sharing task data.
        if(!['qwen3.5:4b','qwen2.5-coder:7b','qwen3:30b-a3b'].includes(model.name)&&this.stats(model,job).passed===null){
          await this.probe(model,job)
          model=(await this.order(job)).find(m=>!tried.has(m.digest))
          if(!model)break
        }
        signal?.throwIfAborted()
        tried.add(model.digest)
        const start=Date.now()
        try{
          const result=await work(model.name)
          this.record(model,job,start,true)
          this.last=model.name
          return result
        }catch(error){
          if(signal?.aborted)throw error
          this.record(model,job,start,false)
        }
      }
      throw Error('No suitable local response. Check Ollama, installed models and free RAM.')
    })
  }
  compareChat(){
    return this.serial(async()=>{
      const lines:string[]=[]
      for(const name of ['qwen3.5:2b','qwen3.5:4b']){
        const model=(await this.order('chat')).find(m=>m.name===name)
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
      for(const job of Object.keys(probes) as Job[]){
        const line=await this.serial(async()=>{
          const allowed=(await this.order(job)).some(m=>m.digest===model.digest&&m.name===model.name)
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
