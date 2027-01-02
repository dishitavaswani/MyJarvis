import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

const kind=process.env.MYJARVIS_BOARD_TEST
const background=process.env.MYJARVIS_BOARD_MINIMIZE==='1'
test('Native consent and verified guest board task',{skip:!kind,timeout:480000},async()=>{
  assert.ok(['form','checklist'].includes(kind))
  assert.ok(process.env.MYJARVIS_TEST_EXE)
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','board-'))
  const app=await electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,
    args:['--user-data-dir='+profile,'--use-fake-device-for-media-stream']})
  try{
    const page=await app.firstWindow()
    // Keep only phase and status diagnostics. Never log payloads, titles or text.
    await app.evaluate(({BrowserWindow},minimize)=>{
      const cp=process.getBuiltinModule('node:child_process')
      const original=cp.execFile
      globalThis.boardTrace=[]
      cp.execFile=(exe,args,opts,done)=>{
        if(!exe.endsWith('wsl.exe'))return original(exe,args,opts,done)
        const step=args.includes('--path')?args[args.indexOf('--path')+1]:'link'
        if(minimize&&step==='link')BrowserWindow.getAllWindows()[0].minimize()
        return original(exe,args,opts,(err,out,stderr)=>{
          let response
          try{response=JSON.parse(out)}catch{}
          const w=BrowserWindow.getAllWindows()[0]
          if(step==='/accessibility/windows'){
            const roots=response?.body?.data?.roots??[]
            globalThis.boardTrace.push(['board',roots.filter(r=>r.title==='Jarvis local board'&&
              r.provider==='linux_atspi').map(r=>[r.active,r.app_name==='jarvis-board.py'])])
          }
          globalThis.boardTrace.push([step,err?.code,response?.status_code,response?.body?.error?.code,
            w?.isVisible(),w?.isMinimized()])
          done(err,out,stderr)
        })
      }
    },background)
    const click=name=>page.getByRole('button',{name,exact:true}).click()
    await click('Desktop')
    await click('Inspect an isolated desktop')
    await page.getByRole('combobox',{name:/Source/}).selectOption('board')
    if(background){
      await page.getByLabel('Describe one board task').fill(kind==='form'?
        'Please save a task called "Prepare the launch brief"':'Mark Review draft and Check formatting as complete')
      await click('Plan task')
      await page.getByText('Review and edit',{exact:true}).waitFor({timeout:65000})
      if(kind==='form')assert.equal(await page.getByLabel('Task title').inputValue(),'Prepare the launch brief')
      else for(const item of ['Review draft','Check formatting','Archive notes'])
        assert.equal(await page.getByRole('checkbox',{name:item,exact:true}).isChecked(),item!=='Archive notes')
      assert.deepEqual(await app.evaluate(()=>globalThis.boardTrace),[])
    }else if(kind==='form')await page.getByLabel('Task title').fill('Draft release notes')
    else{
      await page.getByRole('combobox',{name:'Task',exact:true}).selectOption('checklist')
      for(const item of ['Review draft','Check formatting'])await page.getByLabel(item).check()
    }
    await click('Review task')
    const report=page.getByRole('dialog').locator('[aria-live]')
    await report.locator('h3').or(report.getByText(/cancelled|unverified/i)).first().waitFor({timeout:450000})
    assert.deepEqual(await report.locator('strong').allInnerTexts(),
      kind==='form'?['Verified']:['Verified complete','Verified complete'])
    if(background){
      const changes=(await app.evaluate(()=>globalThis.boardTrace)).filter(row=>row[0]==='/accessibility/action')
      assert.equal(changes.length,2)
      assert.ok(changes.every(row=>row[5]===true&&row[2]===200))
    }
  }finally{
    try{console.log(await app.evaluate(()=>globalThis.boardTrace))}finally{await app.close()}
  }
})
