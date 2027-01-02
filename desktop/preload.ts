import type {Inspection,Report} from '../core/noca'
import type {BoardTask} from '../core/nocaTask'
import type {Preferences,ProfileAction,VisitAction,VisitReply} from '../core/personal'
import type {MicMode,voiceIntent} from '../core/voice'
import type {ScheduleAction,ScheduleState} from '../core/schedule'
import type {DesktopAction,DesktopState} from './control'
import type {Grant,ConnectionRequest} from '../core/permissions'
import type {Storage,StorageAction} from '../core/storage'
import type {Credentials} from '../core/cloud'
import type {Skill,SkillRequest} from '../core/skills'
import { contextBridge, ipcRenderer } from 'electron'
import type {Blueprint,Plan} from '../core/plans'
import type {Run,Coordinator} from '../core/coordinator'
export type Project = {id:number,name:string,updated:number|null,latest:number|null,excerpt:string|null}
export type Source = {id:number,scope:number,name:string}
export type Fact = {id:number,text:string,source:number|null}
export type Message = {id:number,role:'user'|'assistant', content:string, time:number,sources?:Source[], archived?:number}
export type State = {thread?:number,threads?:{id:number,title:string}[],scope:number,messages:Message[], draft:string, muted:boolean}
const bridge = {
  speakers:(name?:string):Promise<{names:string[],selected:string}>=>ipcRenderer.invoke('speakers',name),
  previewVoice:():Promise<void>=>ipcRenderer.invoke('previewVoice'),
  profiles:(request:ProfileAction):Promise<Preferences>=>ipcRenderer.invoke('profiles',request),
  visit:(request:VisitAction):Promise<VisitReply>=>ipcRenderer.invoke('visit',request),
  visitExpired:(receive:()=>void)=>{
    ipcRenderer.on('visit-expired',receive)
    return ()=>{ipcRenderer.off('visit-expired',receive)}
  },
  routines:(request:ScheduleAction):Promise<ScheduleState>=>ipcRenderer.invoke('routines',request),
  routineUpdates:(receive:()=>void)=>{
    ipcRenderer.on('routines-changed',receive)
    return ()=>{ipcRenderer.off('routines-changed',receive)}
  },
  connections:(request:ConnectionRequest):Promise<{items:Grant[],pending?:Grant,results?:string[]}>=>ipcRenderer.invoke('connections',request),
  storage:(request:StorageAction|{action:'file'}|{action:'connect',credentials:Credentials}):Promise<ReturnType<Storage['status']>>=>ipcRenderer.invoke('storage',request),
  skills:(scope:number,request:SkillRequest):Promise<{items:Skill[],preview:string}>=>ipcRenderer.invoke('skills',{scope,request}),
  authorSkill:(scope:number,description:string,body:string):Promise<string>=>ipcRenderer.invoke('authorSkill',{scope,description,body}),
  review:(project:number,revision:number,action:'open'|'apply'):Promise<Run>=>ipcRenderer.invoke('review',{project,revision,action}),
  summaries:():Promise<ReturnType<Coordinator['summaries']>>=>ipcRenderer.invoke('summaries'),
  activity:(project:number):Promise<Run|undefined>=>ipcRenderer.invoke('activity',project),
  control:(project:number,revision:number,action:string):Promise<Run>=>ipcRenderer.invoke('control',{project,revision,action}),
  plan: ():Promise<{plan:Plan|null,ideas:string[]}>=>ipcRenderer.invoke('plan'),
  folder: ():Promise<string>=>ipcRenderer.invoke('folder'),
  outline: ():Promise<Blueprint>=>ipcRenderer.invoke('outline'),
  impact: (idea:string):Promise<string>=>ipcRenderer.invoke('impact',idea),
  idea: (idea:string,save:boolean):Promise<string[]>=>ipcRenderer.invoke('idea',{idea,save}),
  approve: (name:string,revision:number,blueprint:Blueprint,idea:string):Promise<Plan>=>
    ipcRenderer.invoke('approve',{name,revision,blueprint,idea}),
  start: (project:number,revision:number):Promise<Plan>=>ipcRenderer.invoke('start',{project,revision}),
  speechError: (callback:()=>void) => { ipcRenderer.on('speech-error',()=>callback()) },
  load: (): Promise<State> => ipcRenderer.invoke('load'),
  projects: ():Promise<Project[]> => ipcRenderer.invoke('projects'),
  create: (name:string):Promise<State> => ipcRenderer.invoke('create',name),
  open: (id:number):Promise<State> => ipcRenderer.invoke('open',id),
  thread: (id:number|null):Promise<State> => ipcRenderer.invoke('thread',id),
  source: (id:number):Promise<State> => ipcRenderer.invoke('source',id),
  search: (query:string):Promise<(Source & {content:string,time:number})[]> => ipcRenderer.invoke('search',query),
  facts: ():Promise<Fact[]> => ipcRenderer.invoke('facts'),
  remember: (text:string,source:number|null):Promise<Fact[]> => ipcRenderer.invoke('remember',{text,source}),
  revise: (id:number,text:string|null):Promise<Fact[]> => ipcRenderer.invoke('revise',{id,text}),
  save: (draft:string) => ipcRenderer.invoke('draft',draft),
  inspectTarget: (request:Inspection|BoardTask):Promise<Report>=>ipcRenderer.invoke('noca',request),
  stopInspection: ():Promise<void>=>ipcRenderer.invoke('noca-stop'),
  planBoard: (text:string):Promise<BoardTask>=>ipcRenderer.invoke('noca-plan',text),
  clearInspection: (receive:()=>void)=>{
    const listener=()=>receive()
    ipcRenderer.on('clear-inspection',listener)
    return ()=>{ipcRenderer.off('clear-inspection',listener)}
  },
  desktop: (request:DesktopAction):Promise<void>=>ipcRenderer.invoke('desktop',request),
  desktopState: (receive:(state:DesktopState)=>void)=>{
    const listener=(_:Electron.IpcRendererEvent,state:DesktopState)=>receive(state)
    ipcRenderer.on('desktop-state',listener)
    return ()=>{ipcRenderer.off('desktop-state',listener)}
  },
  stop: ()=>ipcRenderer.invoke('stop'),
  progress: (callback:(text:string)=>void)=>{ipcRenderer.on('progress',(_,text)=>callback(text))},
  speaking: (callback:(value:boolean)=>void)=>{ipcRenderer.on('speaking',(_,value)=>callback(value))},
  ask: (draft:string,spoken=false):Promise<Message[]|null> => ipcRenderer.invoke('ask',spoken?{spoken:draft}:draft),
  microphone: (mode?:MicMode):Promise<MicMode>=>ipcRenderer.invoke('microphone',mode),
  micMode: (receive:(mode:MicMode)=>void)=>{ipcRenderer.on('mic-mode',(_,mode)=>receive(mode))},
  earlySpeech: (pcm:Int16Array|null):Promise<void>=>ipcRenderer.invoke('early-speech',pcm),
  hear: (pcm:Int16Array,follow:boolean,occupied:boolean):Promise<ReturnType<typeof voiceIntent>>=>
    ipcRenderer.invoke('hear',{pcm,follow,occupied}),
  mute: (value:boolean) => ipcRenderer.invoke('mute',value),
  dictate: (pcm:Int16Array):Promise<string> => ipcRenderer.invoke('dictate',pcm),
  display: (mode:'float'|'full'|'hide'|'wake')=>ipcRenderer.invoke('display',mode),
  floating: (receive:(value:boolean,visible:boolean)=>void)=>{ipcRenderer.on('floating',(_,value,visible)=>receive(value,visible))},
  timing: ():Promise<string>=>ipcRenderer.invoke('timing'),
  routing: ():Promise<string>=>ipcRenderer.invoke('routing'),
  colibri:(action:string):Promise<{message:string,ready:boolean,enabled:boolean}>=>ipcRenderer.invoke('colibri',action),
  benchmark: (compare=false):Promise<string[]> => ipcRenderer.invoke('benchmark',compare),
  status: ():Promise<string> => ipcRenderer.invoke('status')
}
export type Bridge = typeof bridge
contextBridge.exposeInMainWorld('jarvis',bridge)
