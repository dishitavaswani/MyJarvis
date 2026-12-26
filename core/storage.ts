import type {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {QuotaError,type FileCloud,type MemoryCloud} from './cloud'

const caps={memory:256*1024,files:20*1024*1024,single:2*1024*1024}
type RecordRow={fact:number,key:string,base:string,pending:string,flight:string,removing:number,
  conflict:string|null,remote:string|null,text:string|null}
type Snapshot={id:string,name:string,size:number,handle:string,state:'Queued'|'Uploaded'|'Removing'}
export type StorageAction={action:'status'|'disconnect'|'sync'}|
  {action:'share'|'stop'|'local'|'remote',fact:number}|
  {action:'remove'|'dismiss',id:string}

export class Storage{
  private memory?:MemoryCloud
  private files?:FileCloud
  private syncing=false
  private notices:string[]=[]
  constructor(private db:DatabaseSync,private revise:(id:number,text:string|null)=>void,private limits=caps){
    db.exec(`CREATE TABLE IF NOT EXISTS sharing(
      fact INTEGER PRIMARY KEY,key TEXT UNIQUE,base TEXT DEFAULT '',pending TEXT DEFAULT '',flight TEXT DEFAULT '',
      removing INTEGER DEFAULT 0,conflict TEXT,remote TEXT);
      CREATE TABLE IF NOT EXISTS snapshots(id TEXT PRIMARY KEY,name TEXT,size INTEGER,data BLOB,handle TEXT DEFAULT '',state TEXT DEFAULT 'Queued');
      CREATE TABLE IF NOT EXISTS destinations(service TEXT PRIMARY KEY,identity TEXT)`)
  }
  private records(){
    return this.db.prepare(`SELECT sharing.*,facts.text FROM sharing LEFT JOIN facts ON facts.id=sharing.fact
      ORDER BY removing DESC,fact`).all() as unknown as RecordRow[]
  }
  private snapshots(){
    return this.db.prepare('SELECT id,name,size,handle,state FROM snapshots ORDER BY rowid').all() as unknown as Snapshot[]
  }
  private usage(){
    return {memory:this.records().reduce((n,r)=>n+Buffer.byteLength(r.text??''),0),
      files:this.snapshots().reduce((n,f)=>n+f.size,0)}
  }
  status(){
    return {limits:this.limits,usage:this.usage(),notices:this.notices,
      memory:this.memory?.identity,drive:this.files?.identity,
      records:this.records().map(r=>({fact:r.fact,removing:!!r.removing,conflict:r.conflict!==null,remote:r.remote,
        state:r.conflict!==null?'Conflict':r.removing?'Removing':r.pending?'Queued':'Synced'})),
      files:this.snapshots().map(({id,name,size,state})=>({id,name,size,state}))}
  }
  disconnectDrive(){this.files=undefined}
  connect(cloud:MemoryCloud|FileCloud){
    const service='read' in cloud?'memory':'drive'
    const saved=this.db.prepare('SELECT identity FROM destinations WHERE service=?').get(service)
    if(saved&&saved.identity!==cloud.identity)throw Error('Different destination')
    if('read' in cloud)this.memory=cloud
    else this.files=cloud
    this.notices=[]
  }
  private pin(service:string,identity:string){
    this.db.prepare('INSERT OR IGNORE INTO destinations VALUES(?,?)').run(service,identity)
    if(this.db.prepare('SELECT identity FROM destinations WHERE service=?').get(service)?.identity!==identity)
      throw Error('Destination changed')
  }
  queueFile(name:string,data:Uint8Array){
    if(!data.length||data.length>this.limits.single||this.usage().files+data.length>this.limits.files)
      throw new QuotaError()
    this.db.prepare('INSERT INTO snapshots(id,name,size,data) VALUES(?,?,?,?)').run(randomUUID(),name,data.length,data)
  }
  // Invoked in the same SQLite transaction as editing or forgetting the fact.
  changed(id:number,forget:boolean){
    if(forget){
      this.db.prepare("DELETE FROM sharing WHERE fact=? AND base='' AND flight='' AND conflict IS NULL").run(id)
      this.db.prepare('UPDATE sharing SET removing=1,pending=?,remote=NULL WHERE fact=?').run(randomUUID(),id)
    }else{
      this.db.prepare('UPDATE sharing SET pending=? WHERE fact=? AND removing=0').run(randomUUID(),id)
    }
  }
  private resolve(fact:number,local:boolean){
    const row=this.records().find(item=>item.fact===fact)
    if(!row||row.conflict===null||(!local&&row.removing))throw Error('No conflict to resolve')
    if(local){
      this.db.prepare("UPDATE sharing SET base=conflict,conflict=NULL,remote=NULL,flight='',pending=? WHERE fact=?").run(randomUUID(),fact)
    }else{
      this.revise(fact,row.remote)
      if(row.remote===null)this.db.prepare('DELETE FROM sharing WHERE fact=?').run(fact)
      else this.db.prepare("UPDATE sharing SET base=conflict,conflict=NULL,remote=NULL,flight='',pending='' WHERE fact=?").run(fact)
    }
  }
  async act(command:StorageAction){
    if(this.syncing)throw Error('Sync in progress')
    this.notices=[]
    switch(command.action){
      case 'share':{
        const row=this.db.prepare('SELECT text FROM facts WHERE id=?').get(command.fact)
        if(!row)throw Error('Missing memory')
        if(this.usage().memory+Buffer.byteLength(String(row.text))>this.limits.memory)throw new QuotaError()
        this.db.prepare('INSERT INTO sharing(fact,key,pending) VALUES(?,?,?)').run(command.fact,randomUUID(),randomUUID())
        break
      }
      case 'stop':this.changed(command.fact,true);break
      case 'remote':case 'local':this.resolve(command.fact,command.action==='local');break
      case 'dismiss':
        this.db.prepare("DELETE FROM snapshots WHERE id=? AND state='Removing'").run(command.id)
        break
      case 'remove':
        this.db.prepare("DELETE FROM snapshots WHERE id=? AND handle=''").run(command.id)
        this.db.prepare("UPDATE snapshots SET state='Removing',data=NULL WHERE id=?").run(command.id)
        break
      case 'disconnect':this.memory=undefined;this.files=undefined;break
      case 'sync':
        this.syncing=true
        try{await this.sync()}finally{this.syncing=false}
        break
      case 'status':break
      default:throw Error('Unknown action')
    }
    return this.status()
  }
  private async reconcile(cloud:MemoryCloud,row:RecordRow){
    const remote=await cloud.read(row.key)
    const rev=remote?.revision??''
    const value=row.removing?null:row.text
    const done=(version:string)=>{
      if(row.removing)this.db.prepare('DELETE FROM sharing WHERE fact=?').run(row.fact)
      else this.db.prepare("UPDATE sharing SET base=?,pending='',flight='',remote=NULL,conflict=NULL WHERE fact=?").run(version,row.fact)
    }
    if(remote?.text===value||(!remote&&row.removing&&!row.flight))return done(rev)
    if((rev!==row.base&&(!row.flight||rev!==row.flight))||!row.pending){
      this.db.prepare('UPDATE sharing SET conflict=?,remote=? WHERE fact=?').run(rev,row.removing?null:remote?.text??null,row.fact)
      return
    }
    if(!row.removing&&this.usage().memory>this.limits.memory)throw new QuotaError()
    this.db.prepare('UPDATE sharing SET flight=?,base=? WHERE fact=?').run(row.pending,rev,row.fact)
    if(!await cloud.write(row.key,rev,{revision:row.pending,text:value}))throw Error('Concurrent edit')
    done(row.pending)
  }
  private async sync(){
    const notice=(service:string,error:unknown)=>this.notices.push(service+(error instanceof QuotaError?
      ' limit reached. Pending work retained.':' unavailable or changed. Check the session and retry.'))
    const records=this.records()
    if(records.length&&!this.memory)this.notices.push('Supabase disconnected. Saved locally.')
    if(this.memory&&records.length){
      this.pin('memory',this.memory.identity)
      for(const row of records){
        if(row.conflict!==null)continue
        try{await this.reconcile(this.memory,row)}catch(error){notice('Supabase',error);break}
      }
    }
    const files=this.snapshots().filter(file=>file.state!=='Uploaded')
    if(files.length&&!this.files)this.notices.push('Drive disconnected. Files queued locally.')
    if(this.files&&files.length){
      this.pin('drive',this.files.identity)
      for(const file of files){
        try{
          if(file.state==='Removing'){
            const result=await this.files.trash(file.handle)
            if(result==='missing'){
              this.notices.push('Drive copy missing or inaccessible. Removal unconfirmed. Check Drive before clearing this entry.')
              continue
            }
            this.db.prepare('DELETE FROM snapshots WHERE id=?').run(file.id)
          }else{
            if(!file.handle){
              file.handle=await this.files.reserve()
              this.db.prepare('UPDATE snapshots SET handle=? WHERE id=?').run(file.handle,file.id)
            }
            const data=this.db.prepare('SELECT data FROM snapshots WHERE id=?').get(file.id)!.data as Uint8Array
            await this.files.upload(file.handle,file.name,data)
            this.db.prepare("UPDATE snapshots SET state='Uploaded',data=NULL WHERE id=?").run(file.id)
          }
        }catch(error){notice('Drive',error);break}
      }
    }
  }
}
