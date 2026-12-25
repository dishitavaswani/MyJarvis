import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {chromium,_electron as electron} from 'playwright-core'

test('Installed MyJarvis recovers a profile and runs the local tracker workflow', {timeout:600000},async()=>{
  const executablePath=join(process.env.LOCALAPPDATA,'Programs','MyJarvis','MyJarvis.exe')
  mkdirSync('.test-run',{recursive:true})
  const root=mkdtempSync(resolve('.test-run','installed-'))
  const folder=join(root,'project')
  const profile=join(root,'profile')
  mkdirSync(folder)
  mkdirSync(profile)
  execFileSync('powershell.exe',['-NoProfile','-File','tests/voice.ps1'])
  let app,page,browser
  async function launch(){
    app=await electron.launch({executablePath,cwd:root,args:['--user-data-dir='+profile,
      '--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+resolve('.test-run/hello.wav')]})
    page=await app.firstWindow()
    page.setDefaultTimeout(15000)
    await page.waitForSelector('textarea:not([readonly])')
    assert.equal(await app.evaluate(({app})=>app.isPackaged),true)
    assert.equal(await app.evaluate(({app})=>app.getPath('userData')),profile)
    await app.evaluate(({dialog,shell},folder)=>{
      dialog.showOpenDialog=async()=>({filePaths:[folder],canceled:false})
      shell.openExternal=async url=>{globalThis.preview=url}
    },folder)
  }
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const message=()=>page.getByLabel('Message',{exact:true})
  async function submit(text){
    await message().fill(text)
    await message().press('Enter')
    await page.waitForSelector('textarea:not([readonly])',{timeout:190000})
    assert.equal(await message().inputValue(),'')
  }
  try{
    await launch()
    await submit('Reply only with the word ready.')
    assert.match(await page.locator('.assistant div').innerText(),/ready/i)
    await page.waitForTimeout(3000)
    assert.equal(await page.getByRole('status').innerText(),'')
    await click('Mute')
    await page.keyboard.down('F8')
    await page.getByText('Listening',{exact:true}).waitFor()
    await page.waitForTimeout(3800)
    await page.keyboard.up('F8')
    await page.waitForSelector('textarea:not([readonly])',{timeout:65000})
    assert.match(await message().inputValue(),/capital of france/i)
    console.log('Installed chat, mute and local Whisper passed')
    await message().fill('Resume my tracker idea')
    await page.waitForFunction(async()=> (await window.jarvis.load()).draft==='Resume my tracker idea')
    // On Windows the launch handle may belong to the command wrapper.
    const pid=await app.evaluate(()=>process.pid)
    const stopped=app.waitForEvent('close',{timeout:15000})
    process.kill(pid,'SIGKILL')
    await stopped
    app=undefined
    await launch()
    assert.equal(await message().inputValue(),'Resume my tracker idea')
    assert.equal(await page.locator('article').count(),2)
    await page.getByLabel('Unmute').waitFor()
    console.log('Recovered saved chat, draft and mute after forced exit')
    await submit('I want a personal job application tracker with local SQLite and follow-up dates.')
    await click('Plan')
    await click('Job application tracker')
    await click('Choose folder')
    await click('Approve plan')
    await page.getByRole('checkbox').check()
    await click('Start development')
    await click('Close')
    await click('Activity')
    await page.waitForFunction(()=>/Review|Blocked|Exhausted/.test(document.querySelector('.activity strong')?.innerText),null,{timeout:340000})
    const detail=await page.locator('.activity [role=status]').innerText()
    assert.match(detail,/Walkthrough passed/)
    console.log('Installed OpenCode, Windows checks and Chrome walkthrough passed')
    await click('Open prototype')
    await page.getByRole('button',{name:'Approve and apply',disabled:false}).waitFor()
    const url=await app.evaluate(()=>globalThis.preview)
    assert.match(url,/^http:\/\/127\.0\.0\.1:/)
    browser=await chromium.launch({channel:'chrome'})
    const tracker=await browser.newPage()
    await tracker.goto(url)
    await tracker.getByText('Add your first job',{exact:false}).waitFor()
    await tracker.getByText('+ Add job').click()
    await tracker.getByLabel('Company').fill('Synthetic applicant')
    await tracker.getByLabel('Role').fill('Developer')
    await tracker.getByText('Save job').click()
    await tracker.getByText('Synthetic applicant').waitFor()
    await click('Approve and apply')
    await page.getByText(/Applied to /).waitFor()
    assert.ok(existsSync(join(folder,'Jarvis-tracker-2','v1','server.mjs')))
    await app.close()
    app=undefined
    await assert.rejects(fetch(url))
    await launch()
    await page.getByLabel('Active chat').selectOption('2')
    await click('Activity')
    await click('Open prototype')
    await page.waitForFunction(()=>!document.querySelector('.activity .actions button').disabled)
    await tracker.goto(await app.evaluate(()=>globalThis.preview))
    await tracker.getByText('Synthetic applicant').waitFor()
    console.log('Preview shutdown, relaunch and SQLite persistence passed')
  }finally{
    await browser?.close()
    await app?.close()
  }
})

test('A crashed renderer reloads the saved draft', {timeout:60000},async()=>{
  const executablePath=join(process.env.LOCALAPPDATA,'Programs','MyJarvis','MyJarvis.exe')
  mkdirSync('.test-run',{recursive:true})
  const root=mkdtempSync(resolve('.test-run','renderer-'))
  const app=await electron.launch({executablePath,cwd:root,args:['--user-data-dir='+root]})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await page.getByLabel('Message',{exact:true}).fill('Recover this text')
    await page.waitForFunction(async()=> (await window.jarvis.load()).draft==='Recover this text')
    const recovered=await app.evaluate(async({BrowserWindow})=>{
      const contents=BrowserWindow.getAllWindows()[0].webContents
      const loaded=new Promise(resolve=>contents.once('did-finish-load',resolve))
      contents.forcefullyCrashRenderer()
      await loaded
      return contents.executeJavaScript('window.jarvis.load()')
    })
    assert.equal(recovered.draft,'Recover this text')
  }finally{await app.close()}
})
