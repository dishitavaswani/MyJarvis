import {DatabaseSync} from 'node:sqlite'

export type Routine={
  title:string
  kind:'Reminder'|'Project summary'
  repeat:'Once'|'Daily'|'Weekdays'
  date:string
  time:string
  missed:'Ask'|'Skip'|'Catch up'
  notify:boolean
}
type Entry=Routine&{id:number,due:string,paused:boolean,pending:boolean,result:string,unread:boolean}
type Settings={quietHours:boolean,alerts:boolean,start:string,end:string}
export type ScheduleAction={action:'list'|'read'}|{action:'settings',settings:Settings}|
  {action:'save',routine:Routine,id?:number}|{action:'pause'|'resume'|'delete'|'run'|'skip',id:number}
export type ScheduleState={entries:Entry[],settings:Settings}

const validTime=(s:string)=>typeof s==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)
const pad=(v:number)=>String(v).padStart(2,'0')
function dateKey(d:Date){
  return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
}
function minute(d:Date){return dateKey(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())}

export function quiet({start,end,quietHours}:Settings,time:string){
  if(!quietHours)return false
  return start<end?start<=time&&time<end:time>=start||time<end
}

// Advance calendar days at noon, independent of daylight-saving changes in elapsed hours.
function next(r:Routine,after:string){
  if(r.repeat==='Once')return ''
  const d=new Date(after.slice(0,10)+'T12:00')
  if(r.time<=after.slice(11))d.setDate(d.getDate()+1)
  while(r.repeat==='Weekdays'&&[0,6].includes(d.getDay()))d.setDate(d.getDate()+1)
  return dateKey(d)+'T'+r.time
}

function validate(r:Routine,now:string){
  if(typeof r.title!=='string'||!r.title.trim()||r.title.length>100||
    !['Reminder','Project summary'].includes(r.kind)||!['Once','Daily','Weekdays'].includes(r.repeat)||
    !['Ask','Skip','Catch up'].includes(r.missed)||typeof r.notify!=='boolean'||!validTime(r.time))
    throw Error('Invalid routine')
  if(r.repeat!=='Once')return next(r,now)
  const due=r.date+'T'+r.time
  if(typeof r.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(r.date)||minute(new Date(due))!==due||due<=now)
    throw Error('Choose a future time')
  return due
}

export class Schedule{
  private db:DatabaseSync
  constructor(file:string,private summary:()=>string,private notify:()=>void){
    this.db=new DatabaseSync(file)
    this.db.exec("CREATE TABLE IF NOT EXISTS routines(id INTEGER PRIMARY KEY AUTOINCREMENT,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS preferences(id INTEGER PRIMARY KEY,data TEXT NOT NULL)")
  }
  close(){this.db.close()}
  private settings():Settings{
    const row=this.db.prepare('SELECT data FROM preferences WHERE id=1').get()
    return row?JSON.parse(String(row.data)):{quietHours:true,alerts:true,start:'22:00',end:'07:00'}
  }
  private entries():Entry[]{
    return this.db.prepare('SELECT id,data FROM routines').all().map(row=>({...JSON.parse(String(row.data)),id:row.id}))
  }
  private write(item:Entry){
    this.db.prepare('UPDATE routines SET data=? WHERE id=?').run(JSON.stringify(item),item.id)
  }
  private finish(item:Entry,now:string,skip:boolean){
    const result=skip?'Skipped':item.kind==='Reminder'?'Reminder due':this.summary()
    item.result=now.replace('T',' ')+' · '+result
    item.pending=false
    item.unread=!skip
    item.due=next(item,now)
  }
  tick(date=new Date()){
    const now=minute(date)
    let alert=false,changed=false
    this.db.exec('BEGIN IMMEDIATE')
    try{
      const prefs=this.settings()
      for(const item of this.entries()){
        if(item.paused||item.pending||!item.due||item.due>now)continue
        const missed=item.due<now
        if(missed&&item.missed==='Ask'){
          item.pending=true
          item.unread=true
        }else this.finish(item,now,missed&&item.missed==='Skip')
        this.write(item)
        changed=true
        if(item.unread&&item.notify&&prefs.alerts&&!quiet(prefs,now.slice(11)))alert=true
      }
      this.db.exec('COMMIT')
    }catch(error){this.db.exec('ROLLBACK');throw error}
    // Persist before alerting. A native notification failure must never replay the run.
    if(alert)try{this.notify()}catch{/* Results remain in the local inbox. */}
    return changed
  }
  act(request:ScheduleAction,date=new Date()):ScheduleState{
    const now=minute(date)
    const entries=this.entries()
    const item='id' in request?entries.find(r=>r.id===request.id):undefined
    switch(request.action){
      case 'list':break
      case 'read':
        for(const r of entries)if(r.unread&&!r.pending){r.unread=false;this.write(r)}
        break
      case 'settings':{
        const {quietHours,alerts,start,end}=request.settings
        if(typeof quietHours!=='boolean'||typeof alerts!=='boolean'||!validTime(start)||!validTime(end)||start===end)throw Error('Invalid quiet hours')
        this.db.prepare('INSERT OR REPLACE INTO preferences VALUES(1,?)').run(JSON.stringify({quietHours,alerts,start,end}))
        break
      }
      case 'save':{
        const r=request.routine
        const due=validate(r,now)
        const entry:Entry={id:item?.id??0,kind:r.kind,title:r.title.trim(),repeat:r.repeat,time:r.time,
          date:r.repeat==='Once'?r.date:'',missed:r.missed,notify:r.notify,due,paused:false,pending:false,result:'',unread:false}
        if(item)this.write(entry)
        else if(request.id===undefined)this.db.prepare('INSERT INTO routines(data) VALUES(?)').run(JSON.stringify(entry))
        else throw Error('Unknown routine')
        break
      }
      default:{
        if(!item)throw Error('Unknown routine')
        if(request.action==='delete'){
          this.db.prepare('DELETE FROM routines WHERE id=?').run(item.id)
          break
        }
        if(request.action==='pause'&&item.due)item.paused=true
        else if(request.action==='resume'&&item.paused){
          item.paused=false
          if(!item.pending&&item.due<=now)this.finish(item,now,true)
        }else if((request.action==='run'||request.action==='skip')&&item.pending&&!item.paused){
          this.finish(item,now,request.action==='skip')
        }else throw Error('Unavailable action')
        this.write(item)
      }
    }
    return {entries:this.entries(),settings:this.settings()}
  }
}
