export const prefix='Colibri | '
const base='http://127.0.0.1:8000/v1'

export function providerFor(name:string){
  if(!name.startsWith(prefix))return {provider:'ollama',baseURL:'http://127.0.0.1:11434/v1',id:name}
  const id=name.slice(prefix.length)
  if(!/^[\w][\w.:-]*(\/[\w][\w.:-]*)*$/.test(id)||id.length>160||/cloud|\.\.|__proto__|constructor|prototype/i.test(id))
    throw Error('Unsupported Colibri model')
  return {provider:'colibri',baseURL:base,id}
}

export async function inspectColibri(){
  const response=await fetch(base+'/models',{redirect:'error',signal:AbortSignal.timeout(1500)})
  if(!response.ok)throw Error('Colibri unavailable')
  const {data}=await response.json()
  const m=Array.isArray(data)&&data.length===1&&data[0]
  const context=m?.context_length??m?.max_model_len
  if(m?.owned_by!=='colibri'||typeof m.id!=='string'||m.remote_host||m.remote_model||
    !Array.isArray(m.capabilities)||!m.capabilities.includes('chat')||
    !Number.isSafeInteger(context)||context<4096)throw Error('Expected one Colibri chat model with 4096+ context')
  const name=prefix+m.id
  providerFor(name)
  return {name,digest:JSON.stringify(['colibri',m.id,context,m.created]),size:0,context_length:context}
}

type Request={messages?:unknown,format?:unknown,options?:{num_predict?:number,temperature?:number}}
export async function completeColibri(name:string,body:Request,signal:AbortSignal,progress?:(text:string)=>void){
  const {id}=providerFor(name)
  const response=await fetch(base+'/chat/completions',{method:'POST',redirect:'error',
    signal:AbortSignal.any([signal,AbortSignal.timeout(180000)]),headers:{'Content-Type':'application/json'},
    body:JSON.stringify({model:id,messages:body.messages,stream:!!progress,
      max_tokens:body.options?.num_predict,temperature:body.options?.temperature,
      response_format:body.format?{type:'json_schema',json_schema:{name:'jarvis',schema:body.format}}:undefined})})
  if(!response.ok)throw Error('Colibri generation failed')
  if(progress&&response.body&&response.headers.get('content-type')?.includes('text/event-stream')){
    const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer='',text='',stopped=false
    try{
      while(true){
        const {value,done}=await reader.read()
        if(done)break
        buffer+=value
        const lines=buffer.split('\n')
        buffer=lines.pop()!
        for(const line of lines){
          if(!line.startsWith('data:'))continue
          const data=line.slice(5).trim()
          if(data==='[DONE]'){
            if(stopped&&text.trim())return text.trim()
            throw Error('Incomplete Colibri reply')
          }
          const event=JSON.parse(data)
          if(event.error)throw Error('Colibri stream failed')
          const choice=event.choices?.[0]
          if(choice?.finish_reason)stopped=choice.finish_reason==='stop'
          if(typeof choice?.delta?.content==='string'){
            text+=choice.delta.content
            progress(text)
          }
        }
      }
      throw Error('Interrupted Colibri stream')
    }finally{await reader.cancel().catch(()=>{})}
  }
  const result=(await response.json()).choices?.[0]
  const text=result?.message?.content
  if(result?.finish_reason!=='stop'||typeof text!=='string'||!text.trim())throw Error('Invalid Colibri reply')
  return text.trim()
}
