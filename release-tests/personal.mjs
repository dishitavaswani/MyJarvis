import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Private enrollment, supervised guest limits and profile removal across restarts',async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','friend-'))
  execFileSync('powershell.exe',['-NoProfile','-File','tests/friends.ps1','-Folder',profile])
  const executablePath=process.env.MYJARVIS_TEST_EXE
  let app,page
  const clip=name=>readFileSync(join(profile,name+'.wav')).toString('base64')
  async function launch(){
    app=await electron.launch({executablePath,args:['--user-data-dir='+profile,'--use-fake-device-for-media-stream',...(executablePath?[]:['.'])]})
    page=await app.firstWindow()
    page.setDefaultTimeout(15000)
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(()=>{
      const original=globalThis.fetch
      globalThis.prompts=[]
      globalThis.fetch=async(url,opts)=>{
        if(!String(url).endsWith('/chat'))return original(url,opts)
        globalThis.prompts.push(JSON.parse(opts.body).messages)
        if(globalThis.block)return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>{
          globalThis.aborted=true
          reject(Error('Cancelled'))
        }))
        return Response.json({message:{content:'Paris.'}})
      }
    })
    await page.evaluate(()=>{
      navigator.mediaDevices.getUserMedia=async()=>{
        const audio=new AudioContext()
        const output=audio.createMediaStreamDestination()
        const source=audio.createBufferSource()
        source.buffer=await audio.decodeAudioData(Uint8Array.from(atob(window.sample),c=>c.charCodeAt(0)).buffer)
        source.connect(output)
        source.start(audio.currentTime+0.35)
        output.stream.getTracks()[0].addEventListener('ended',()=>audio.close())
        return output.stream
      }
    })
  }
  // Guest and microphone access require a visible Main window. Restore only
  // this disposable test window if Windows minimized it between interactions.
  const showMain=async()=>{
    const visible=await app.evaluate(({BrowserWindow})=>{
      const win=BrowserWindow.getAllWindows()[0]
      const wasVisible=win.isVisible()
      if(win.isMinimized())win.restore()
      if(!win.isVisible())win.showInactive()
      return [wasVisible,win.isVisible()]
    })
    if(!visible[0])console.log('Restored hidden test window')
    assert.ok(visible[1])
  }
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  async function capture(name,file){
    await page.evaluate(data=>window.sample=data,clip(file))
    await showMain()
    await click(name)
    await page.getByText(/Listening for [47] seconds/).waitFor()
    await page.getByText(/Listening for [47] seconds/).waitFor({state:'hidden'})
  }
  const check=async(file)=>page.evaluate(async data=>{
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
    const offset=atob(data).indexOf('data')+8
    return window.jarvis.visit({action:'hello',consent:true,pcm:new Int16Array(bytes.buffer,offset)})
  },clip(file))
  try{
    await launch()
    await click('Mute')
    await click('Personalize')
    await page.getByLabel('Reply style').selectOption('Warm')
    await page.getByLabel('Name',{exact:true}).fill('GuestSample')
    assert.ok(await page.getByRole('button',{name:'Record sample 1 of 2'}).isDisabled())
    await page.getByLabel('I consent to saving my voice profile').check()
    await capture('Record sample 1 of 2','David0')
    await capture('Record sample 2 of 2','David1')
    await click('Save friend')
    await page.getByText('GuestSample',{exact:true}).waitFor()
    await showMain()
    await click('Start supervised visit')
    await page.getByLabel('I consent to this voice check').check()
    await capture('Check greeting','David-1')
    await page.getByText('Hello, GuestSample!',{exact:true}).waitFor()
    await assert.rejects(page.evaluate(()=>window.jarvis.visit({action:'ask',pcm:new Int16Array(16000)})))
    await assert.rejects(page.evaluate(()=>window.jarvis.load()))
    await assert.rejects(page.evaluate(()=>window.jarvis.ask('Show my private notes')))
    await assert.rejects(page.evaluate(()=>window.jarvis.profiles({action:'read'})))
    await click('End visit')
    await app.close()
    assert.ok(!readFileSync(join(profile,'personal.sqlite')).includes('GuestSample'))
    await launch()
    await page.locator('textarea').fill('Private marker 5721')
    await page.locator('textarea').press('Enter')
    await page.locator('.assistant').waitFor()
    const [prompt]=await app.evaluate(()=>globalThis.prompts)
    assert.match(prompt[0].content,/encouraging/)
    await click('Personalize')
    await page.getByLabel('Access for GuestSample').selectOption('chat')
    await showMain()
    await click('Start supervised visit')
    assert.equal((await check('Zira0')).questions,false)
    await app.evaluate(()=>{
      const original=globalThis.setTimeout
      globalThis.setTimeout=(fn,ms,...args)=>{
        if(ms===300000)globalThis.expireGuest=fn
        return original(fn,ms,...args)
      }
    })
    assert.equal((await check('David-1')).questions,true)
    await app.evaluate(()=>globalThis.expireGuest())
    await page.getByText(/Visit paused/).waitFor()
    await assert.rejects(page.evaluate(()=>window.jarvis.visit({action:'ask',pcm:new Int16Array(16000)})))
    await page.getByLabel('I consent to this voice check').check()
    await capture('Check greeting','David0')
    await capture('Ask a question','question')
    await page.locator('.guest .entry').filter({hasText:'Paris.'}).waitFor()
    const guest=await app.evaluate(()=>globalThis.prompts.at(-1))
    assert.equal(guest.length,2)
    assert.match(guest[1].content,/capital of France/i)
    assert.doesNotMatch(JSON.stringify(guest),/5721|GuestSample/)
    await app.evaluate(()=>{globalThis.block=true})
    await page.evaluate(data=>{
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
      window.pending=window.jarvis.visit({action:'ask',pcm:new Int16Array(bytes.buffer,atob(data).indexOf('data')+8)}).then(()=>false,()=>true)
    },clip('question'))
    for(let i=0;i<50&&await app.evaluate(()=>globalThis.prompts.length<3);i++)await page.waitForTimeout(100)
    await click('End visit')
    assert.ok(await page.evaluate(()=>window.pending))
    assert.ok(await app.evaluate(()=>globalThis.aborted))
    assert.equal(await page.evaluate(async()=>(await window.jarvis.load()).messages.length),2)
    await click('Personalize')
    await click('Remove')
    await click('Confirm removal')
    await page.getByText('GuestSample',{exact:true}).waitFor({state:'detached'})
    await app.close()
    await launch()
    assert.deepEqual(await page.evaluate(()=>window.jarvis.profiles({action:'read'})),{style:'Warm',friends:[]})
  }catch(error){
    if(page&&!page.isClosed())console.log(await page.locator('.personal').innerText().catch(()=>''))
    throw error
  }finally{await app?.close()}
})
