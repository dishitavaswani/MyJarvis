import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

// Explicit live test. Only visit these fixed public pages from a disposable profile.
test('Packaged local report compares two public pages and discloses a failed page',async()=>{
  const profile=mkdtempSync(resolve('.test-run','public-'))
  const executablePath=process.env.MYJARVIS_TEST_EXE
  assert.ok(executablePath)
  const app=await electron.launch({executablePath,args:['--user-data-dir='+profile]})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await page.getByLabel('Mute',{exact:true}).click()
    const links=['https://www.python.org/about/','https://www.python.org/','https://missing.invalid/']
    await app.evaluate(({dialog},urls)=>{
      dialog.showMessageBox=async(_,opts)=>({response:Number(opts.detail.startsWith(urls.join('\n')+'\n\n'))})
    },links)
    const box=page.locator('textarea')
    await box.fill('Research: Write a short report comparing how these pages introduce Python programming. Cite both pages individually. '+links.join(' '))
    await box.press('Enter')
    const reply=page.locator('.assistant div')
    await reply.waitFor({timeout:195000})
    const content=await reply.innerText()
    console.log(content.slice(0,800))
    const body=content.split('\n\nSources')[0]
    assert.match(body,/\[1\]/)
    assert.match(body,/\[2\]/)
    assert.doesNotMatch(body,/excerpts for review/)
    assert.match(content,/Could not read\nhttps:\/\/missing.invalid/)
  }finally{await app.close()}
})
