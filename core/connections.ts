import {randomUUID} from 'node:crypto'
import type {DatabaseSync} from 'node:sqlite'
import {connectCloud} from './cloud'
import type {Storage} from './storage'
import {vault,type Vault} from './vault'
import {signIn} from './oauth'
import {services,type Grant,type Login} from './permissions'

const profiles={
  GitHub:'https://api.github.com/user',
  Google:'https://openidconnect.googleapis.com/v1/userinfo',
  LinkedIn:'https://api.linkedin.com/v2/userinfo'
}
const github='https://api.github.com/'
const google='https://www.googleapis.com/'
const operations:Record<string,()=>string>={
  repos:()=>github+'user/repos?per_page=10&sort=updated',
  issues:()=>github+'issues?filter=assigned&state=open&per_page=10',
  profile:()=>profiles.LinkedIn,
  drive:()=>google+'drive/v3/files?pageSize=10&fields=files(name)&q=trashed%3Dfalse',
  calendar:()=>google+'calendar/v3/calendars/primary/events?maxResults=10&singleEvents=true&orderBy=startTime&fields=items(summary,start)&timeMin='+encodeURIComponent(new Date().toISOString()),
  inbox:()=>'https://gmail.googleapis.com/gmail/v1/users/me/labels/INBOX?fields=messagesUnread'
}
function display(value:unknown){
  return typeof value==='string'?value.slice(0,200).replace(/[\r\n]/g,' '):''
}
function format(right:string,data:any):string[]{
  switch(right){
    case 'repos':return data.slice(0,10).map((r:any)=>display(r.full_name))
    case 'issues':return data.slice(0,10).map((r:any)=>'#'+Number(r.number)+' '+display(r.title))
    case 'profile':return [display(data.name)||[display(data.given_name),display(data.family_name)].join(' ')]
    case 'drive':return (data.files??[]).slice(0,10).map((r:any)=>display(r.name))
    case 'calendar':return (data.items??[]).slice(0,10).map((r:any)=>display(r.start.dateTime??r.start.date)+' · '+display(r.summary))
    case 'inbox':return [Number(data.messagesUnread??0)+' unread inbox messages']
    default:throw Error('Unsupported action')
  }
}

export class Connections{
  private pending?:{grant:Grant,token:string}
  private temporary=new Map<string,{grant:Grant,token:string}>()
  private login?:AbortController
  private drive?:string
  constructor(private db:DatabaseSync,private storage:Storage,private secrets:Vault=vault,private request:typeof fetch=(url,init)=>fetch(url,init),
    private now=Date.now){
    db.exec('CREATE TABLE IF NOT EXISTS connections(id TEXT PRIMARY KEY, grant_json TEXT NOT NULL)')
  }
  list(){
    const saved=this.db.prepare('SELECT grant_json FROM connections').all().map(row=>JSON.parse(String(row.grant_json)) as Grant)
    return saved.concat([...this.temporary.values()].map(item=>item.grant))
  }
  cancel(){
    this.login?.abort()
    this.pending=undefined
  }
  private async get(url:string,token:string,signal:AbortSignal){
    const response=await this.request(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},
      redirect:'error',credentials:'omit',signal:AbortSignal.any([signal,AbortSignal.timeout(20000)])})
    if(!response.ok)throw Error('Provider refused request')
    return response.json() as Promise<any>
  }
  async begin(login:Login,open:Parameters<typeof signIn>[1]){
    this.cancel()
    const controller=this.login=new AbortController()
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(300000)])
    const result=await signIn(login,open,signal,this.request)
    signal.throwIfAborted()
    const token=result.access_token
    if(typeof token!=='string'||!token||token.length>8192)throw Error('Sign-in failed')
    const {service,rights}=login
    const user=await this.get(profiles[service],token,signal)
    signal.throwIfAborted()
    const account=service==='GitHub'?String(user.id??''):user.sub
    if(typeof account!=='string'||!/^[a-zA-Z0-9_.-]{1,200}$/.test(account))throw Error('Missing identity')
    const label=display(user.login??user.email??user.name)||account
    const until=result.expires_in===undefined?0:this.now()+Number(result.expires_in)*1000
    if(!Number.isSafeInteger(until)||until<0)throw Error('Invalid expiry')
    const grant={id:randomUUID(),service,account,label,rights:[...new Set(rights)],until,saved:false}
    this.pending={grant,token}
    return grant
  }
  async approve(id:string,saved:boolean){
    const pending=this.pending
    if(!pending||pending.grant.id!==id||typeof saved!=='boolean')throw Error('Review this account first')
    const {token}=pending
    const grant={...pending.grant,saved}
    if(grant.until&&this.now()>=grant.until)throw Error('Session expired')
    if(this.list().some(row=>row.service===grant.service&&row.account===grant.account))
      throw Error('Disconnect the previous account first')
    if(saved){
      await this.secrets('save',id,token)
      try{
        if(this.pending!==pending)throw Error('Approval cancelled')
        this.db.prepare('INSERT INTO connections VALUES(?,?)').run(id,JSON.stringify(grant))
      }catch(error){
        await this.secrets('delete',id)
        throw error
      }
    }else{
      grant.until=Math.min(grant.until||Infinity,this.now()+900000)
      this.temporary.set(id,{grant,token})
    }
    this.pending=undefined
  }
  private check(id:string,right:string){
    const grant=this.list().find(row=>row.id===id)
    if(!grant||!Object.hasOwn(services[grant.service],right)||!grant.rights.includes(right)||
       (grant.until&&this.now()>=grant.until))throw Error('Access denied or expired')
    return grant
  }
  async read(id:string,right:string){
    const grant=this.check(id,right)
    const token=grant.saved?await this.secrets('read',id):this.temporary.get(id)?.token
    if(!token)throw Error('Sign in again')
    const guard=()=>this.check(id,right)
    guard()
    if(right==='snapshots'){
      const drive=await connectCloud({service:'Drive',token},(url,options)=>{
        guard()
        return this.request(url,options)
      })
      guard()
      this.storage.connect(drive)
      this.drive=id
      return ['Drive linked. Review queued changes in Storage before syncing.']
    }
    const response=await this.get(operations[right](),token,new AbortController().signal)
    guard()
    return format(right,response)
  }
  async revoke(id:string,right?:string){
    const grant=this.list().find(row=>row.id===id)
    if(!grant)throw Error('Unknown account')
    if(right&&!grant.rights.includes(right))throw Error('Unknown grant')
    grant.rights=right?grant.rights.filter(item=>item!==right):[]
    if(this.drive===id&&!grant.rights.includes('snapshots')){
      this.storage.disconnectDrive()
      this.drive=undefined
    }
    if(grant.saved)this.db.prepare('UPDATE connections SET grant_json=? WHERE id=?').run(JSON.stringify(grant),id)
    if(!grant.rights.length){
      if(grant.saved)await this.secrets('delete',id)
      this.temporary.delete(id)
      this.db.prepare('DELETE FROM connections WHERE id=?').run(id)
    }
  }
}
