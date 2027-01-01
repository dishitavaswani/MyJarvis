import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

// Deliberately manual at the native consent dialog. Never mock the CLI or grant.
const target=process.env.MYJARVIS_NOCA_TARGET
test('Read a linked NOCA Lite desktop with one-time consent',{skip:!target,timeout:300000},async()=>{
  assert.match(target,/^[a-z0-9][a-z0-9-]{0,18}$/)
  assert.ok(process.env.MYJARVIS_TEST_EXE)
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','noca-live-'))
  const app=await electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,
    args:['--user-data-dir='+profile,'--use-fake-device-for-media-stream']})
  try{
    const page=await app.firstWindow()
    const click=name=>page.getByRole('button',{name,exact:true}).click()
    await click('Desktop')
    await click('Inspect an isolated desktop')
    await page.getByRole('combobox',{name:/Source/}).selectOption('live')
    await page.getByLabel('NOCA sandbox name').fill(target)
    await page.getByLabel(/Explain counts/).check()
    await click('Review inspection')
    const report=page.getByRole('dialog').locator('[aria-live]')
    await report.locator('h3').or(report.getByText(/cancelled|unavailable/i)).first().waitFor({timeout:260000})
    assert.equal(await report.locator('h3').count(),1,'Live inspection was declined or failed')
    assert.equal(await report.locator('h3').innerText(),target)
    const values=await report.locator('strong').allInnerTexts()
    assert.equal(values.length,3)
    for(const value of values.slice(0,2))assert.match(value,/^\d+$/)
    assert.ok(values[2].startsWith('/'))
    const summary=await report.locator('p').last().innerText()
    assert.match(summary,/^The desktop (has|shows) /)
    console.log('Verified directory and local explanation. Windows and sessions:',values.slice(0,2))
    await click('Back to Windows')
    await page.getByRole('button',{name:'Scan windows'}).waitFor()
  }finally{await app.close()}
})
