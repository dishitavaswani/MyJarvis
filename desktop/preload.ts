import { contextBridge, ipcRenderer } from 'electron'
export type Project = {id:number,name:string,updated:number|null,latest:number|null,excerpt:string|null}
export type Source = {id:number,scope:number,name:string}
export type Fact = {id:number,text:string,source:number|null}
export type Message = {id:number,role:'user'|'assistant', content:string, time:number,sources?:Source[], archived?:number}
export type State = {scope:number,messages:Message[], draft:string, muted:boolean}
const bridge = {
  speechError: (callback:()=>void) => { ipcRenderer.on('speech-error',()=>callback()) },
  load: (): Promise<State> => ipcRenderer.invoke('load'),
  projects: ():Promise<Project[]> => ipcRenderer.invoke('projects'),
  create: (name:string):Promise<State> => ipcRenderer.invoke('create',name),
  open: (id:number):Promise<State> => ipcRenderer.invoke('open',id),
  search: (query:string):Promise<(Source & {content:string,time:number})[]> => ipcRenderer.invoke('search',query),
  facts: ():Promise<Fact[]> => ipcRenderer.invoke('facts'),
  remember: (text:string,source:number|null):Promise<Fact[]> => ipcRenderer.invoke('remember',{text,source}),
  revise: (id:number,text:string|null):Promise<Fact[]> => ipcRenderer.invoke('revise',{id,text}),
  save: (draft:string) => ipcRenderer.invoke('draft',draft),
  ask: (draft:string):Promise<Message[]> => ipcRenderer.invoke('ask',draft),
  mute: (value:boolean) => ipcRenderer.invoke('mute',value),
  dictate: (pcm:Int16Array):Promise<string> => ipcRenderer.invoke('dictate',pcm),
  status: ():Promise<boolean> => ipcRenderer.invoke('status')
}
export type Bridge = typeof bridge
contextBridge.exposeInMainWorld('jarvis',bridge)
