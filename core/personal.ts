import {situation} from './delivery'
import {DatabaseSync} from 'node:sqlite'

export type Style='Cinematic'|'Direct'|'Warm'
export type Friend={id:number,name:string,questions:boolean}
export type Preferences={style:Style,friends:Friend[]}
export type VisitAction={action:'start'|'end'}|{action:'hello',pcm:Int16Array,consent:boolean}|{action:'ask',pcm:Int16Array}
export type VisitReply={text:string,questions:boolean}
export type ProfileAction={action:'read'}|{action:'style',style:Style}|
  {action:'enroll',consent:boolean,name:string,questions:boolean,samples:Int16Array[]}|
  {action:'access',id:number,questions:boolean}|{action:'remove',id:number}

export function personality(style:Style,question:string){
  const tone=style==='Direct'?'Be succinct and straightforward. Avoid jokes.':
    style==='Warm'?'Be friendly, specific and encouraging.':
    'Speak with calm confidence and occasional understated dry wit. Never belittle the user or take credit for their work.'
  const mood=situation(question)
  const guidance=mood==='support'?'Stay serious and supportive. Avoid jokes. Acknowledge the difficulty briefly and offer one practical next step.':
    mood==='success'?'Acknowledge the specific achievement without sarcasm or exaggerated praise.':
    mood==='task'?'Lead with the recommendation and its main tradeoff. Point out any risky assumption.':
    'Use natural contractions. On follow-ups, pick up the thread without another greeting or a recap.'
  return (mood==='support'?'':tone+' ')+guidance+' Avoid canned praise. Be honest about uncertainty. Disagree respectfully when warranted.'
}

// Text-dependent acoustic comparison for a social greeting only. Never authenticate with it.
export function signature(pcm:Int16Array){
  if(!(pcm instanceof Int16Array)||pcm.length<8000||pcm.length>96000)throw Error('Invalid clip')
  const bands=Array.from({length:24},(_,i)=>2*Math.cos(2*Math.PI*100*1.18**i/16000))
  const window=Array.from({length:512},(_,i)=>0.5-0.5*Math.cos(2*Math.PI*i/511))
  const sum=bands.map(()=>0)
  let frames=0
  for(let i=0;i+512<=pcm.length;i+=256){
    let energy=0
    for(let j=0;j<512;j++)energy+=pcm[i+j]**2
    if(energy/512<380**2)continue
    frames++
    // Goertzel power at logarithmically spaced frequencies, normalized for volume.
    bands.forEach((k,b)=>{
      let a=0,c=0
      for(let j=0;j<512;j++){
        const next=pcm[i+j]*window[j]+k*a-c
        c=a
        a=next
      }
      sum[b]+=Math.log(0.001+Math.max(0,a*a+c*c-k*a*c)/energy)
    })
  }
  if(frames<24)throw Error('Insufficient speech')
  return sum.map(x=>x/frames)
}
export function distance(a:number[],b:number[]){
  return Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0)/a.length)
}

type Saved=Omit<Friend,'id'>&{voice:number[]}
type Protection={encryptString:(text:string)=>Buffer,decryptString:(data:Buffer)=>string}
export class Personal{
  private db:DatabaseSync
  constructor(file:string,private protection:Protection){
    this.db=new DatabaseSync(file)
    this.db.exec("PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS friends(id INTEGER PRIMARY KEY AUTOINCREMENT,data BLOB); CREATE TABLE IF NOT EXISTS tone(id INTEGER PRIMARY KEY,style TEXT); CREATE TABLE IF NOT EXISTS speaker(id INTEGER PRIMARY KEY,name TEXT)")
  }
  close(){this.db.close()}
  speaker(){
    return String(this.db.prepare('SELECT name FROM speaker WHERE id=1').get()?.name??'')
  }
  setSpeaker(name:string){
    this.db.prepare('INSERT OR REPLACE INTO speaker VALUES(1,?)').run(name)
  }
  style():Style{
    return (this.db.prepare('SELECT style FROM tone WHERE id=1').get()?.style as Style)??'Cinematic'
  }
  private profiles(){
    return this.db.prepare('SELECT id,data FROM friends').all().map(row=>{
      const data:Saved=JSON.parse(this.protection.decryptString(Buffer.from(row.data as Uint8Array)))
      return {id:Number(row.id),...data}
    })
  }
  match(voice:number[]):Friend|undefined{
    const matches=this.profiles().map(p=>({...p,d:distance(p.voice,voice)})).sort((a,b)=>a.d-b.d)
    const first=matches[0]
    if(!first||first.d>0.55||(matches[1]&&matches[1].d-first.d<0.12))return
    return {id:first.id,name:first.name,questions:first.questions}
  }
  list():Preferences{
    return {style:this.style(),friends:this.profiles().map(({id,name,questions})=>({id,name,questions}))}
  }
  async act(request:ProfileAction,recognize:(pcm:Int16Array)=>Promise<string>,signal?:AbortSignal){
    const encode=(profile:Saved)=>this.protection.encryptString(JSON.stringify(profile))
    switch(request.action){
      case 'read':break
      case 'style':
        if(!['Cinematic','Direct','Warm'].includes(request.style))throw Error('Unknown style')
        this.db.prepare('INSERT OR REPLACE INTO tone VALUES(1,?)').run(request.style)
        break
      case 'enroll':{
        const {name,consent,questions,samples}=request
        if(consent!==true||typeof questions!=='boolean'||typeof name!=='string'||
          !/^\p{L}[\p{L}\p{M} '’-]{0,31}$/u.test(name.trim())||!Array.isArray(samples)||samples.length!==2)
          throw Error('Invalid enrollment')
        const first=await greeting(samples[0],recognize)
        signal?.throwIfAborted()
        const second=await greeting(samples[1],recognize)
        signal?.throwIfAborted()
        if(distance(first,second)>0.55)throw Error('Samples differ')
        const voice=first.map((v,i)=>(v+second[i])/2)
        if(this.profiles().some(p=>distance(p.voice,voice)<0.45||p.name.toLowerCase()===name.trim().toLowerCase()))
          throw Error('Duplicate friend')
        this.db.prepare('INSERT INTO friends(data) VALUES(?)').run(encode({name:name.trim(),questions,voice}))
        break
      }
      case 'access':{
        const profile=this.profiles().find(p=>p.id===request.id)
        if(!profile||typeof request.questions!=='boolean')throw Error('Unknown friend')
        const {name,voice}=profile
        this.db.prepare('UPDATE friends SET data=? WHERE id=?').run(encode({name,voice,questions:request.questions}),request.id)
        break
      }
      case 'remove':
        if(!Number.isSafeInteger(request.id))throw Error('Invalid id')
        this.db.prepare('DELETE FROM friends WHERE id=?').run(request.id)
        break
      default:throw Error('Unknown action')
    }
    return this.list()
  }
}

export async function greeting(pcm:Int16Array,recognize:(pcm:Int16Array)=>Promise<string>){
  const voice=signature(pcm)
  const text=await recognize(pcm)
  if(text.toLowerCase().replace(/[.,!?]/g,'').replace(/\s+/g,' ').trim()!=='hey jarvis nice to meet you')throw Error('Greeting not recognized')
  return voice
}
