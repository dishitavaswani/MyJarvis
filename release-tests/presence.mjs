import {execFileSync,spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Quiet launch, summon, compact chat, idle polling, close and explicit quit',async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','tray-'))
  const executablePath=process.env.MYJARVIS_TEST_EXE
  const launching=electron.launch({executablePath,args:['--user-data-dir='+profile,'--tray','--alternate-shortcut',...(executablePath?[]:['.'])]})
  let hiddenPid
  if(executablePath){
    // Packaged Playwright waits for navigation. Inspect Windows before the first page is requested.
    for(let i=0;i<100&&!existsSync(resolve(profile,'models.sqlite'));i++)await delay(100)
    await delay(800)
    const status=execFileSync('powershell.exe',['-NoProfile','-Command',`
      $p=Get-CimInstance Win32_Process -Filter "Name='MyJarvis.exe'" | Where-Object {
        $_.CommandLine.Contains($env:TRAY_TEST_PROFILE) -and $_.CommandLine.Contains('--tray')
      }
      Get-Process -Id $p.ProcessId | Select-Object Id,@{Name='Window';Expression={$_.MainWindowHandle.ToInt64()}} | ConvertTo-Json
    `],{windowsHide:true,env:{...process.env,TRAY_TEST_PROFILE:profile},encoding:'utf8'})
    const info=JSON.parse(status)
    hiddenPid=info.Id
    spawn(executablePath,['--user-data-dir='+profile],{stdio:'ignore'})
    assert.equal(info.Window,0)
  }
  const app=await launching
  let pid
  try{
    pid=await app.evaluate(async({app})=>{await app.whenReady();return process.pid})
    console.log('Quiet launch ready')
    const state=()=>app.evaluate(({BrowserWindow,globalShortcut})=>{
      const [w]=BrowserWindow.getAllWindows()
      return [w.isVisible(),w.isAlwaysOnTop(),globalShortcut.isRegistered('Control+Alt+Shift+J')]
    })
    if(executablePath){
      assert.equal(pid,hiddenPid)
      assert.deepEqual(await state(),[true,false,true])
    }else{
      assert.deepEqual(await state(),[false,false,true])
      assert.ok(['','about:blank'].includes(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.getURL())))
    }
    const summon=()=>app.evaluate(({app})=>{app.emit('second-instance',{},[])})
    await app.evaluate(()=>{
      globalThis.polls=0
      globalThis.fetch=async url=>{
        globalThis.polls++
        return Response.json({models:[]})
      }
    })
    if(!executablePath)await summon()
    console.log('Summoned')
    const page=await app.firstWindow()
    page.setDefaultTimeout(8000)
    await page.waitForSelector('textarea:not([readonly])')
    const click=name=>page.getByRole('button',{name,exact:true}).click()
    const box=page.locator('textarea')
    await box.fill('Keep my draft')
    await click('Float')
    await page.waitForSelector('.floating')
    assert.deepEqual(await state(),[true,true,true])
    assert.equal(await box.inputValue(),'Keep my draft')
    await click('Mute')
    await click('Full app')
    await page.waitForSelector('main:not(.floating)')
    assert.deepEqual(await state(),[true,false,true])
    await click('Models')
    await click('Compare 2B and 4B')
    await page.getByText(/2b · missing/i).waitFor()
    await click('Close')
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close())
    await page.waitForSelector('main[data-awake="false"]')
    assert.deepEqual(await state(),[false,false,true])
    const count=await app.evaluate(()=>globalThis.polls)
    assert.ok(count>0)
    await page.waitForTimeout(16000)
    assert.equal(await app.evaluate(()=>globalThis.polls),count)
    await summon()
    await page.waitForSelector('main[data-awake="true"]')
    assert.equal(await box.inputValue(),'Keep my draft')
    await page.getByLabel('Unmute').waitFor()
    await click('Float')
    await click('Hide')
    assert.equal((await state())[0],false)
  }finally{await app.close()}
  assert.throws(()=>process.kill(pid,0),{code:'ESRCH'})
})
