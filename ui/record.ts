import {Utterance} from '../core/voice'

async function capture(onFrame:(frame:Int16Array)=>void,level:(peak:number)=>void,ended?:()=>void){
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
  const stop=()=>stream.getTracks().forEach(track=>track.stop())
  try{
    const context=new AudioContext({sampleRate:16000})
    const source=context.createMediaStreamSource(stream)
    const processor=context.createScriptProcessor(1024,1,1)
    processor.onaudioprocess=event=>{
      const input=event.inputBuffer.getChannelData(0)
      let peak=0
      for(const sample of input)peak=Math.max(peak,Math.abs(sample))
      level(peak)
      onFrame(Int16Array.from(input,value=>Math.max(-1,Math.min(1,value))*32767))
    }
    if(ended)stream.getAudioTracks()[0].onended=ended
    source.connect(processor).connect(context.destination)
    return ()=>{
      stop()
      processor.onaudioprocess=null
      processor.disconnect()
      source.disconnect()
      void context.close()
    }
  }catch(error){stop();throw error}
}

export async function record(level:(peak:number)=>void=()=>{}){
  const samples=new Int16Array(60*16000)
  let length=0
  const stop=await capture(frame=>{
    const take=frame.subarray(0,samples.length-length)
    samples.set(take,length)
    length+=take.length
  },level)
  return ()=>{stop();return samples.slice(0,length)}
}

export async function listen(allowed:()=>boolean,receive:(pcm:Int16Array,occupied:boolean)=>Promise<void>,lost:()=>void,level:(peak:number)=>void,state:()=>'busy'|'follow'|'wake',preview:(pcm:Int16Array|null)=>void){
  let processing=false
  let onset:ReturnType<typeof state>='wake'
  const segment=new Utterance(pcm=>{if(!pcm||onset!=='busy')preview(pcm)})
  const stop=await capture(frame=>{
    if(processing||!allowed()){segment.reset();return}
    if(!segment.inSpeech)onset=state()
    const audio=segment.feed(frame,onset==='follow')
    if(!audio)return
    processing=true
    void receive(audio,onset==='busy').finally(()=>{processing=false})
  },level,lost)
  return ()=>{segment.reset();stop()}
}
