export async function record(){
  const stream=await navigator.mediaDevices.getUserMedia({audio:true})
  const stop=()=>stream.getTracks().forEach(track=>track.stop())
  try {
    const context=new AudioContext({sampleRate:16000})
    const source=context.createMediaStreamSource(stream)
    const processor=context.createScriptProcessor(2048,1,1)
    const samples=new Int16Array(60*16000)
    let length=0
    processor.onaudioprocess=event=>{
      for(const value of event.inputBuffer.getChannelData(0)){
        if(length<samples.length) samples[length++]=Math.max(-1,Math.min(1,value))*32767
      }
    }
    source.connect(processor).connect(context.destination)
    return ()=>{
      stop()
      processor.disconnect()
      source.disconnect()
      void context.close()
      return samples.slice(0,length)
    }
  } catch(error){stop();throw error}
}
