import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {EventEmitter} from 'node:events'

// Exercise the trusted setup handler without touching Windows packages or the network.
test('Fresh PC simulation, fixed packages, cancellation, download verification and retry',async()=>{
  const bundle=buildSync({entryPoints:['desktop/setup.ts'],bundle:true,platform:'node',write:false,external:['electron']})
  let handler,sender,approval=0,server=false,installed=false,fail=true
  const commands=[],pulls=[]
  class Window extends EventEmitter{
    webContents=sender=Object.assign(new EventEmitter(),{mainFrame:{},setWindowOpenHandler(){}})
    async loadFile(file){sender.getURL=()=>pathToFileURL(file).href}
    isDestroyed(){return false}
    destroy(){this.emit('closed')}
  }
  const mocks={
    electron:{app:{getGPUInfo:async()=>({gpuDevice:[{deviceString:'test GPU'}]})},BrowserWindow:Window,
      ipcMain:{handle:(_,fn)=>handler=fn,removeHandler(){}},dialog:{showMessageBox:async()=>({response:approval})}},
    'node:fs':{existsSync:file=>file.endsWith('winget.exe')||installed&&file.endsWith('npm-cli.js'),
      statfsSync:()=>({bavail:100,bsize:2**30})},
    'node:os':{cpus:()=>[{model:'test'}],release:()=> 'test',totalmem:()=>16*2**30},
    'node:child_process':{execFile(file,args,options,done){
      if(args[0]==='--version')return done(null,{stdout:installed?'v26.0.0':''})
      commands.push([file,args])
      if(fail)return done(Error('installer failed'))
      installed=true
      done(null,{stdout:''})
    }}
  }
  const fetch=async(url,options)=>{
    if(!server)throw Error('offline')
    if(url.endsWith('/pull')){
      pulls.push(JSON.parse(options.body).model)
      return Response.json({status:'success'})
    }
    return Response.json({models:pulls.map(name=>({name,digest:'test',size:100}))})
  }
  const mod={exports:{}},require=createRequire(import.meta.url)
  const load=new Function('module','require','__dirname','fetch',bundle.outputFiles[0].text)
  load(mod,id=>mocks[id]??require(id),resolve('dist'),fetch)
  const finished=mod.exports.guide()
  const act=id=>handler({sender,senderFrame:sender.mainFrame},id)
  assert.ok((await act('scan')).rows.some(r=>r.id==='OpenJS.NodeJS'&&r.action==='Install'))
  assert.ok((await act('arbitrary-command')).error)
  await act('OpenJS.NodeJS')
  assert.equal(commands.length,0)
  approval=1
  assert.ok((await act('OpenJS.NodeJS')).error)
  fail=false
  const retry=await act('OpenJS.NodeJS')
  assert.match(retry.rows[2].detail,/Detected/)
  assert.deepEqual(commands[1][1],['install','--id','OpenJS.NodeJS','--exact','--source','winget','--disable-interactivity'])
  await act('@opencode/cli@2.6.4')
  assert.deepEqual(commands[2][1].slice(1),['install','--global','@opencode/cli@2.6.4'])
  server=true
  assert.ok((await act('qwen3.5:2b')).canTest)
  assert.ok((await act('qwen3.5:2b')).error)
  assert.deepEqual(pulls,['qwen3.5:2b'])
  await handler({sender,senderFrame:sender.mainFrame},'finish',{voice:false,mic:false,login:false})
  await finished
})
