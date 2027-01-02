import {app,BrowserWindow,dialog,globalShortcut,Menu,nativeImage,screen,shell,Tray} from 'electron'
import {existsSync,renameSync,unlinkSync} from 'node:fs'
import {join} from 'node:path'

export function startup(path:string,exe:string){
  const backup=path+'.previous'
  function enabled(){
    if(!existsSync(path))return false
    const link=shell.readShortcutLink(path)
    return link.target===exe&&link.args==='--tray'
  }
  function toggle(){
    if(enabled()){
      unlinkSync(path)
      if(existsSync(backup))renameSync(backup,path)
      return
    }
    if(existsSync(backup))throw Error('Backup already exists')
    if(existsSync(path)){
      const link=shell.readShortcutLink(path)
      const installed=join(process.env.LOCALAPPDATA!,'Programs','MyJarvis','MyJarvis.exe')
      if(link.target!==installed||link.args)throw Error('Unknown shortcut')
      renameSync(path,backup)
    }
    try{
      if(!shell.writeShortcutLink(path,'create',{target:exe,args:'--tray',description:'MyJarvis in the system tray'})||!enabled())
        throw Error('Shortcut failed')
    }catch(error){
      if(existsSync(backup)&&!existsSync(path))renameSync(backup,path)
      throw error
    }
  }
  return {enabled,toggle}
}

function icon(){
  const pixels=Buffer.alloc(32*32*4)
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const radius=Math.hypot(x-15.5,y-15.5)
    if(radius<15)pixels.writeUInt32LE(radius<5||radius>11?0xff69dded:0xff10212e,(y*32+x)*4)
  }
  return nativeImage.createFromBitmap(pixels,{width:32,height:32})
}

export function presence(win:BrowserWindow,load:()=>void,onHide:()=>void,onMicOff?:()=>void,onSetup?:()=>void,onStopNoca?:()=>void){
  const tray=new Tray(icon())
  const shortcut=app.commandLine.hasSwitch('user-data-dir')&&process.argv.includes('--alternate-shortcut')?'Control+Alt+Shift+J':'Control+Alt+J'
  const login=startup(join(app.getPath('appData'),'Microsoft','Windows','Start Menu','Programs','Startup','MyJarvis.lnk'),process.execPath)
  let floating=false,loaded=false,quitting=false,maximized=false
  let bounds=win.getBounds()
  function notify(){
    if(!win.webContents.isLoading())win.webContents.send('floating',floating,win.isVisible()&&!win.isMinimized())
  }
  win.webContents.on('did-finish-load',notify)
  win.on('hide',notify)
  win.on('minimize',notify)
  win.on('restore',notify)
  function show(compact:boolean){
    if(win.isDestroyed()||quitting)return
    if(win.isMinimized())win.restore()
    if(compact!==floating){
      if(compact){
        maximized=win.isMaximized()
        bounds=win.getNormalBounds()
        if(maximized)win.unmaximize()
        const area=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
        const width=Math.min(460,area.width),height=Math.min(480,area.height)
        win.setMinimumSize(380,320)
        win.setBounds({x:area.x+Math.max(0,area.width-width-18),y:area.y+Math.max(0,area.height-height-18),width,height})
      }else{
        win.setMinimumSize(620,520)
        win.setBounds(bounds)
        if(maximized)win.maximize()
      }
      floating=compact
      win.setAlwaysOnTop(compact)
    }
    if(!loaded){loaded=true;load()}
    win.show()
    win.focus()
    // On some Windows desktops the default floating level silently loses its topmost flag.
    if(compact&&!win.isAlwaysOnTop())win.setAlwaysOnTop(true,'normal')
    notify()
  }
  function hide(){
    if(quitting||(!win.isVisible()&&!win.isMinimized()))return
    onHide()
    win.hide()
  }
  win.on('close',event=>{if(!quitting){event.preventDefault();hide()}})
  const toggle=()=>floating&&win.isVisible()&&!win.isMinimized()?hide():show(true)
  const registered=globalShortcut.register(shortcut,toggle)
  tray.setToolTip('MyJarvis')
  tray.on('click',()=>show(false))
  function menu(){
    let checked=false
    try{checked=login.enabled()}catch{/* Handle unreadable links on activation. */}
    tray.setContextMenu(Menu.buildFromTemplate([
      {label:'Open MyJarvis',click:()=>show(false)},
      {label:registered?'Floating assistant    Ctrl + Alt + J':'Floating assistant (shortcut unavailable)',click:toggle},
      {label:'Hide to tray',click:hide},
      {label:'Stop NOCA',click:()=>onStopNoca?.()},
      {label:'Disable microphone',click:()=>onMicOff?.()},
      {type:'separator'},
      {label:'Start this build in tray at sign-in',type:'checkbox',enabled:app.isPackaged,checked,click:async()=>{
        try{
          const {response}=await dialog.showMessageBox({buttons:['Cancel','Confirm'],defaultId:0,cancelId:0,
            message:checked?'Disable this startup shortcut and restore any previous MyJarvis shortcut?':
              'Launch this copy at Windows sign-in? The existing MyJarvis startup shortcut will be backed up until you turn this off.',
            detail:process.execPath})
          if(response===1&&checked===login.enabled())login.toggle()
        }catch{dialog.showErrorBox('Startup unavailable','Check the MyJarvis shortcut and backup in your Startup folder.')}
        menu()
      }},
      {label:'Check setup and models',click:onSetup},
      {label:'Quit MyJarvis',click:()=>app.quit()}
    ]))
  }
  menu()
  app.on('second-instance',(_,args)=>{if(!args.includes('--tray'))show(false)})
  app.once('before-quit',()=>{
    quitting=true
    if(registered)globalShortcut.unregister(shortcut)
    tray.destroy()
  })
  if(!process.argv.includes('--tray'))show(false)
  return (mode:unknown)=>{
    if(mode==='listening'||mode==='standby'){
      if(!quitting)tray.setToolTip(mode==='listening'?'MyJarvis · Listening for Hey Jarvis':'MyJarvis')
    }else if(mode==='wake'){
      if(!win.isVisible()||win.isMinimized())show(true)
    }else if(mode==='hide')hide()
    else if(mode==='full'||mode==='float')show(mode==='float')
  }
}
