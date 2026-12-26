import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Author, test, approve, invoke, import an update and revoke in the desktop app',{timeout:550000},async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','skill-window-'))
  const executablePath=process.env.MYJARVIS_TEST_EXE
  const app=await electron.launch({executablePath,args:['--user-data-dir='+profile,...(executablePath?[]:['.'])]})
  try{
    const page=await app.firstWindow()
    page.setDefaultTimeout(15000)
    await page.waitForSelector('textarea:not([readonly])')
    const button=name=>page.getByRole('button',{name,exact:true})
    const click=name=>button(name).click()
    await click('Mute')
    await click('Skills')
    const dialog=page.getByRole('dialog',{name:'Skills'})
    await dialog.getByLabel('Command name').fill('echo')
    await dialog.getByLabel('Describe a skill or request a revision').fill('Repeat the user text exactly. One sentence of instructions only.')
    await click('Draft with Jarvis')
    await dialog.getByText('Drafting with Ollama…').waitFor({state:'hidden',timeout:245000})
    const instructions=dialog.getByLabel('Instructions',{exact:true})
    assert.ok((await instructions.inputValue()).trim())
    await instructions.fill('Reply only with the exact input string. Do not add any other words.')
    await click('Save inactive version')
    await button('Test in isolation').waitFor()
    assert.equal(await button('Approve and activate').count(),0)
    await click('Test in isolation')
    await dialog.getByText(/Sample reply/).waitFor({timeout:190000})
    assert.ok(await button('Approve and activate').isDisabled())
    await dialog.getByRole('checkbox',{name:/I reviewed/}).check()
    await click('Approve and activate')
    await button('Revoke access').waitFor()
    await dialog.getByRole('button',{name:'Close'}).click()
    const message=page.getByLabel('Message',{exact:true})
    await message.fill('/echo ORCHID')
    await message.press('Enter')
    await page.waitForSelector('.assistant',{timeout:190000})
    assert.match(await page.locator('.assistant div').innerText(),/ORCHID/i)
    await app.evaluate(()=>{
      const previous=globalThis.fetch
      globalThis.fetch=(url,options)=>url==='https://raw.githubusercontent.com/example/repo/main/SKILL.md'
        ?Promise.resolve(new Response('Summarize the supplied message.')):previous(url,options)
    })
    await click('Skills')
    await dialog.getByLabel('Command name').fill('echo')
    await dialog.getByLabel('Public GitHub file URL').fill('https://github.com/example/repo/blob/main/SKILL.md')
    await dialog.getByLabel(/Request recent/).check()
    await click('Import for review')
    await dialog.getByText('Summarize the supplied message.',{exact:true}).waitFor()
    assert.match(await dialog.locator('option:checked').innerText(),/v2.*Inactive/)
    await dialog.getByRole('combobox').selectOption({index:1})
    await click('Revoke access')
    await button('Test in isolation').waitFor()
    await dialog.getByRole('button',{name:'Close'}).click()
    await message.fill('/echo BLOCKED')
    await message.press('Enter')
    await page.getByText(/Skill unavailable/).waitFor()
    assert.equal(await page.locator('.assistant').count(),1)
  }finally{await app.close()}
})
