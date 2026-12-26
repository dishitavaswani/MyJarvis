import {randomUUID} from 'node:crypto'

export type Remote={revision:string,text:string|null}
export type MemoryCloud={
  identity:string
  read:(key:string)=>Promise<Remote|null>
  write:(key:string,base:string,value:Remote)=>Promise<boolean>
}
export type FileCloud={
  identity:string
  reserve:()=>Promise<string>
  upload:(id:string,name:string,data:Uint8Array)=>Promise<void>
  trash:(id:string)=>Promise<void|'missing'>
}
export type Credentials={service:'Supabase'|'Drive',token:string,project?:string,publishable?:string}
export class QuotaError extends Error{}
const identifier=/^[a-zA-Z0-9_-]{1,160}$/
function checked(value:string){
  if(typeof value!=='string'||!identifier.test(value))throw Error('Invalid identifier')
  return value
}

export async function connectCloud(config:Credentials,request=fetch):Promise<MemoryCloud|FileCloud>{
  const {service,token,project,publishable}=config
  if(typeof token!=='string'||!token.trim()||token.length>8192)throw Error('Invalid session')
  const headers:Record<string,string>={Authorization:'Bearer '+token}
  const send=async(url:string,method='GET',body?:string|Buffer,type='application/json')=>{
    const result=await request(url,{method,body:body as BodyInit,redirect:'error',credentials:'omit',
      headers:{...headers,'Content-Type':type},signal:AbortSignal.timeout(20000)})
    if(result.status===429||result.status===507)throw new QuotaError()
    return result
  }
  const json=async(response:Response)=>{
    if(!response.ok)throw Error('Provider unavailable')
    return response.json() as Promise<any>
  }
  if(service==='Supabase'){
    if(typeof project!=='string'||typeof publishable!=='string'||!/^[a-z0-9]{10,40}$/.test(project)||!publishable||!/^sb_publishable_[\w-]+$/.test(publishable))
      throw Error('Invalid project or publishable key')
    const host='https://'+project+'.supabase.co'
    headers.apikey=publishable
    const user=await json(await send(host+'/auth/v1/user'))
    const identity=project+'/'+checked(user.id)
    const table=host+'/rest/v1/jarvis_memories'
    const filter=(key:string)=>'?id=eq.'+checked(key)
    return {identity,
      async read(key){
        const rows=await json(await send(table+filter(key)+'&select=revision,text'))
        if(!Array.isArray(rows)||rows.length>1)throw Error('Unexpected data')
        if(!rows.length)return null
        const {revision,text}=rows[0]
        if(text!==null&&(typeof text!=='string'||!text.trim()||text.length>400))throw Error('Invalid remote memory')
        return {revision:checked(revision),text}
      },
      async write(key,base,value){
        const url=base?table+filter(key)+'&revision=eq.'+checked(base):table
        headers.Prefer='return=representation'
        const response=await send(url,base?'PATCH':'POST',JSON.stringify({id:checked(key),...value}))
        if(response.status===409)return false
        const rows=await json(response)
        return rows.length===1&&rows[0].revision===value.revision
      }}
  }
  if(service!=='Drive')throw Error('Unknown provider')
  const drive='https://www.googleapis.com/drive/v3/'
  const about=async()=>json(await send(drive+'about?fields=user(permissionId),storageQuota(limit,usage)'))
  const identity=checked((await about()).user.permissionId)
  return {identity,
    async reserve(){
      return checked((await json(await send(drive+'files/generateIds?count=1&space=drive'))).ids[0])
    },
    async upload(id,name,data){
      checked(id)
      const {storageQuota:q}=await about()
      if(q?.limit&&Number(q.usage)+data.length>Number(q.limit))throw new QuotaError()
      const boundary='jarvis-'+randomUUID()
      const metadata=JSON.stringify({id,name,appProperties:{jarvisSnapshot:id}})
      const body=Buffer.concat([Buffer.from('--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+metadata+
        '\r\n--'+boundary+'\r\nContent-Type: application/octet-stream\r\n\r\n'),data,Buffer.from('\r\n--'+boundary+'--\r\n')])
      const response=await send('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart','POST',body,'multipart/related; boundary='+boundary)
      if(response.status===409){
        const copy=await json(await send(drive+'files/'+id+'?fields=appProperties,size,trashed'))
        if(copy.appProperties?.jarvisSnapshot===id&&Number(copy.size)===data.length&&!copy.trashed)return
        throw Error('Drive conflict')
      }
      if((await json(response)).id!==id)throw Error('Wrong file')
    },
    async trash(id){
      const url=drive+'files/'+checked(id)
      const response=await send(url+'?fields=appProperties,trashed')
      if(response.status===404)return 'missing'
      if(!response.ok)throw Error('Cannot verify Drive copy')
      const copy=await json(response)
      if(copy.appProperties?.jarvisSnapshot!==id)throw Error('Unknown copy')
      if(!copy.trashed)await json(await send(url,'PATCH',JSON.stringify({trashed:true})))
    }}
}
