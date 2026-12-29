export type MicMode='off'|'push'|'wake'|'strict'
export const followMs=12000

export function voiceIntent(text:string,follow:boolean,busy:boolean){
  const clean=text.trim()
  const prefix=/^hey[,\s]+jarvis\b[.,!?:\s-]*/i.exec(clean)
  if(!prefix&&(!follow||busy))return
  const question=clean.slice(prefix?.[0].length??0).trim()
  if(/^(stop listening|disable (the )?microphone)[.!?]*$/i.test(question))return {action:'disable'} as const
  if(/^(stop|cancel|never mind|nevermind|that's all|goodbye)[.!?]*$/i.test(question))return {action:'stop'} as const
  if(/^(wait|hold on|one moment|pause)[.!?]*$/i.test(question))return {action:'pause'} as const
  if(busy)return
  if(!question)return prefix?{action:'ready'} as const:undefined
  if(question.startsWith('/')||question.length>1500||/^[\[(]|^(thank you for watching|thanks for watching|you)[.!\s]*$/i.test(question))return
  return {action:'ask',question} as const
}

// One 64 ms frame at 16 kHz. Retain a short pre-roll to capture the onset of speech.
function loudFrame(frame:Int16Array){
  let energy=0
  for(const sample of frame)energy+=sample*sample
  return energy/frame.length>380**2
}

export class Utterance{
  constructor(private preview?:(audio:Int16Array|null)=>void){}
  private pending=false
  private snapshot(){
    const audio=new Int16Array(this.frames.length*1024)
    this.frames.forEach((f,i)=>audio.set(f,i*1024))
    return audio
  }
  private cancel(){
    if(this.pending)this.preview?.(null)
    this.pending=false
  }
  private frames:Int16Array[]=[]
  private voiced=0
  private quiet=0
  reset(){this.cancel();this.frames=[];this.voiced=0;this.quiet=0}
  get inSpeech(){return this.voiced>0}
  feed(frame:Int16Array,follow=false){
    const loud=loudFrame(frame)
    this.frames.push(frame)
    if(loud){this.cancel();this.voiced++;this.quiet=0}
    else if(!this.voiced){
      if(this.frames.length>4)this.frames.shift()
      return
    }else this.quiet++
    // Preserve the pause after "Hey Jarvis" and avoid cutting off brief commands.
    const endFrames=follow&&this.voiced>=18?7:10
    if(this.quiet<endFrames&&this.frames.length<320){
      // Overlap recognition with silence. Never commit an intent here.
      if(this.preview&&this.voiced>=16&&this.quiet===4){
        this.pending=true
        this.preview(this.snapshot())
      }
      return
    }
    this.pending=false
    const audio=this.voiced>=3?this.snapshot():undefined
    this.reset()
    return audio
  }
}

type Decode=(pcm:Int16Array,signal:AbortSignal)=>Promise<string>

// Only a final recording with the same prefix and a silent tail can claim a result.
export class EarlyRecognition{
  private pending?:{pcm:Int16Array,abort:AbortController,result:Promise<string|undefined>,timer:NodeJS.Timeout}
  constructor(private decode:Decode){}
  clear(){
    const entry=this.pending
    this.pending=undefined
    if(entry){clearTimeout(entry.timer);entry.abort.abort()}
  }
  start(pcm:Int16Array,session:AbortSignal){
    this.clear()
    if(session.aborted||!(pcm instanceof Int16Array)||pcm.length<20*1024||
      pcm.length>320*1024||pcm.length%1024)return
    const abort=new AbortController()
    const signal=AbortSignal.any([session,abort.signal])
    const result=this.decode(pcm,signal).catch(()=>undefined)
    const timer=setTimeout(()=>this.clear(),2000)
    this.pending={pcm,abort,result,timer}
  }
  async finish(pcm:Int16Array,session:AbortSignal){
    session.throwIfAborted()
    const entry=this.pending
    if(entry&&pcm instanceof Int16Array){
      const n=entry.pcm.length
      let match=pcm.length>n&&pcm.length<=n+6*1024&&pcm.length%1024===0&&
        entry.pcm.every((value,i)=>pcm[i]===value)
      for(let i=n;match&&i<pcm.length;i+=1024)match=!loudFrame(pcm.subarray(i,i+1024))
      if(match){
        this.pending=undefined
        clearTimeout(entry.timer)
        const text=await entry.result
        session.throwIfAborted()
        if(text?.trim())return text
      }
    }
    if(entry&&this.pending===entry)this.clear()
    return this.decode(pcm,session)
  }
}
