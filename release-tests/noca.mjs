import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Desktop switches between Windows and NOCA, gates reads and cancels work',{timeout:120000},async()=>{
  mkdirSync('.test-run',{recursive:true})
  const app=await electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,
    args:['--user-data-dir='+mkdtempSync(resolve('.test-run','noca-')),'--use-fake-device-for-media-stream']})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await app.evaluate(({dialog,BrowserWindow})=>{
      BrowserWindow.getAllWindows()[0].show()
      globalThis.events=[]
      globalThis.policy='deny'
      dialog.showMessageBox=async(_,options)=>{
        globalThis.events.push(options.message)
        return {response:globalThis.policy==='deny'?0:1}
      }
      const cp=process.getBuiltinModule('node:child_process')
      const original=cp.execFile
      cp.execFile=(exe,args,opts,done)=>{
        if(!/\\(wsl|reg)\.exe$/i.test(exe))return original(exe,args,opts,done)
        globalThis.events.push(args)
        if(exe.endsWith('reg.exe'))done(null,globalThis.policy==='missing'?'':'DistributionName REG_SZ Ubuntu')
        else if(globalThis.policy==='wait'){
          opts.signal.addEventListener('abort',()=>{globalThis.events.push('aborted');done(Error('aborted'))})
        }else{
          const path=args[args.indexOf('--path')+1]
          const body=path==='/accessibility/windows'?{windows:[{title:'private'}]}:
            path==='/session/count'?{count:3}:{working_directory:'/home/fixture'}
          done(null,JSON.stringify({data:{status_code:200,body}}))
        }
        return {}
      }
    })
    const click=name=>page.getByRole('button',{name,exact:true}).click()
    const policy=value=>app.evaluate((_,value)=>{globalThis.policy=value;globalThis.events=[]},value)
    const events=()=>app.evaluate(()=>globalThis.events)
    page.setDefaultTimeout(9000)
    await click('Desktop')
    await click('Inspect an isolated desktop')
    await click('Run simulation')
    await page.getByText('/home/demo/project',{exact:true}).waitFor()
    assert.deepEqual(await events(),[])
    await page.getByRole('combobox',{name:/Source/}).selectOption('live')
    await page.getByLabel('NOCA sandbox name').fill('lite-1')
    await click('Review inspection')
    await page.getByText(/Inspection cancelled/).waitFor()
    assert.deepEqual(await events(),['Inspect NOCA Lite target lite-1?'])
    await policy('missing')
    await click('Review inspection')
    await page.getByText('Setup required',{exact:true}).waitFor()
    assert.equal((await events()).length,2)
    await policy('allow')
    await click('Review inspection')
    await page.getByText('/home/fixture',{exact:true}).waitFor()
    const log=await events()
    assert.equal(log.length,5)
    for(const args of log.slice(2)){
      assert.deepEqual(args.slice(0,11),['--distribution','Ubuntu','--user','jarvis','--cd','~','--exec','/usr/local/bin/noca','task','send','lite-1'])
      assert.equal(args[args.indexOf('--method')+1],'GET')
    }
    await policy('wait')
    await click('Review inspection')
    for(let i=0;i<50&&(await events()).length<3;i++)await page.waitForTimeout(50)
    await click('Stop inspection')
    await page.getByText(/Stopped. No further checks/).waitFor()
    for(let i=0;i<50&&(await events()).length<4;i++)await page.waitForTimeout(50)
    assert.equal((await events()).at(-1),'aborted')
    await policy('deny')
    await page.getByRole('combobox',{name:/Source/}).selectOption('demo')
    await page.getByLabel(/Explain counts/).check()
    await click('Run simulation')
    const explanation=page.getByRole('dialog',{name:'Desktop permissions'}).locator('[aria-live] p').last()
    await page.getByText('/home/demo/project',{exact:true}).waitFor({timeout:80000})
    assert.equal(await page.locator('dialog[open] [aria-live] p').count(),4)
    const answer=await explanation.innerText()
    console.log('Local NOCA explanation',answer)
    assert.match(answer,/^The simulated desktop (has|shows) 2 visible windows and 1 registered browser session\. (The working directory is listed above|The workspace reported its working directory)\.$/)
    assert.doesNotMatch(answer,/Local explanation unavailable|home\/demo/)
    assert.deepEqual(await events(),[])
    await click('Back to Windows')
    await page.getByRole('button',{name:'Scan windows'}).waitFor()
  }finally{await app.close()}
})
