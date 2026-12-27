import {ipcRenderer} from 'electron'

window.addEventListener('DOMContentLoaded',()=>{
  const field=(id:string)=>document.getElementById(id) as HTMLInputElement
  if(location.hash==='#review'){
    document.querySelectorAll('label').forEach(el=>el.hidden=true)
    field('finish').textContent='Done'
  }
  const status=field('status')
  const list=document.querySelector('main')!
  let canTest=false,micReady=false
  async function act(id:string){
    document.querySelectorAll('button,input').forEach(el=>(el as HTMLButtonElement).disabled=true)
    status.textContent=id==='scan'?'Checking this PC…':id==='test'?'Waiting for a local reply…':'Working… Keep this window open.'
    try{
      const result=await ipcRenderer.invoke('guide',id,{voice:field('voice').checked,mic:field('mic').checked,login:field('login').checked})
      if(!result)return
      if(result.error){status.textContent=result.error;return}
      canTest=result.canTest
      micReady=result.micReady
      if(!micReady)field('mic').checked=false
      field('micNote').textContent=micReady?'':' (requires Visual C++ x64)'
      field('hardware').textContent=result.hardware
      list.replaceChildren()
      for(const row of result.rows){
        const item=document.createElement('article')
        const name=document.createElement('b'),detail=document.createElement('span')
        name.textContent=row.name
        detail.textContent=row.detail
        item.append(name,detail)
        if(row.action){
          const button=document.createElement('button')
          button.textContent=row.action
          button.setAttribute('aria-label',row.action+' '+row.name)
          button.onclick=()=>void act(row.id)
          item.append(button)
        }
        list.append(item)
      }
      status.textContent=result.notice||(canTest?'Chat model detected. Test a local reply when ready.':'Chat needs a local model. You can still open Jarvis.')
    }catch{status.textContent='Setup unavailable. Restart Jarvis to retry.'}
    finally{
      document.querySelectorAll('button,input').forEach(el=>(el as HTMLButtonElement).disabled=false)
      field('test').disabled=!canTest
      field('mic').disabled=!micReady
    }
  }
  for(const id of ['finish','test','scan'])field(id).onclick=()=>void act(id)
  void act('scan')
})
