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
export class Utterance{
  private frames:Int16Array[]=[]
  private voiced=0
  private quiet=0
  reset(){this.frames=[];this.voiced=0;this.quiet=0}
  get inSpeech(){return this.voiced>0}
  feed(frame:Int16Array,follow=false){
    let energy=0
    for(const sample of frame)energy+=sample*sample
    const loud=energy/frame.length>380**2
    this.frames.push(frame)
    if(loud){this.voiced++;this.quiet=0}
    else if(!this.voiced){
      if(this.frames.length>4)this.frames.shift()
      return
    }else this.quiet++
    // Preserve the pause after "Hey Jarvis" and avoid cutting off brief commands.
    const endFrames=follow&&this.voiced>=18?7:10
    if(this.quiet<endFrames&&this.frames.length<320)return
    const frames=this.frames,voiced=this.voiced
    this.reset()
    if(voiced<3)return
    const audio=new Int16Array(frames.length*frame.length)
    frames.forEach((f,i)=>audio.set(f,i*frame.length))
    return audio
  }
}
