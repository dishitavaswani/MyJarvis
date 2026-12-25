import { contextBridge, ipcRenderer } from 'electron'
export type Message = {role:'user'|'assistant', content:string, time:number}
export type State = {messages:Message[], draft:string, muted:boolean}
const bridge = {
  speechError: (callback:()=>void) => { ipcRenderer.on('speech-error',()=>callback()) },
  load: (): Promise<State> => ipcRenderer.invoke('load'),
  save: (draft:string) => ipcRenderer.invoke('draft',draft),
  ask: (draft:string):Promise<Message[]> => ipcRenderer.invoke('ask',draft),
  mute: (value:boolean) => ipcRenderer.invoke('mute',value),
  dictate: (pcm:Int16Array):Promise<string> => ipcRenderer.invoke('dictate',pcm),
  status: ():Promise<boolean> => ipcRenderer.invoke('status')
}
export type Bridge = typeof bridge
contextBridge.exposeInMainWorld('jarvis',bridge)
