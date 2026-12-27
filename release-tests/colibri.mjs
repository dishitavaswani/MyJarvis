import {test} from 'node:test'
import {mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Packaged Main chat enables, uses and disables simulated Colibri',async()=>{
  const profile=mkdtempSync(resolve('.test-run','hybrid-'))
  const app=await electron.launch({executablePath:process.env.MYJARVIS_TEST_EXE,args:['--user-data-dir='+profile]})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await page.getByLabel('Mute',{exact:true}).click()
    await app.evaluate(()=>{
      const original=globalThis.fetch
      globalThis.fetch=(url,options)=>{
        if(!String(url).startsWith('http://127.0.0.1:8000/'))return original(url,options)
        if(url.endsWith('/models'))return Promise.resolve(Response.json({data:[{
          id:'demo',created:1,owned_by:'colibri',capabilities:['chat'],context_length:8192}]}))
        const {messages,stream}=JSON.parse(options.body)
        const content=stream?'Hybrid test succeeded.':messages[0].content.startsWith('Correct')?'return x + y;':'["design","build","launch"]'
        return Promise.resolve(Response.json({choices:[{message:{content},finish_reason:'stop'}]}))
      }
    })
    const click=name=>page.getByRole('button',{name,exact:true}).click({timeout:8000})
    await click('Models')
    await click('Check Colibri')
    await click('Test and enable Colibri')
    await page.getByText(/demo plan passed/).waitFor({timeout:8000})
    await page.getByRole('dialog',{name:'Local models'}).getByText('Close',{exact:true}).click()
    await page.locator('textarea').fill('Explain system architecture')
    await page.locator('textarea').press('Enter')
    await page.getByText('Hybrid test succeeded.',{exact:true}).waitFor({timeout:10000})
    await click('Models')
    await click('Disable Colibri')
    await page.getByText('Colibri off',{exact:true}).waitFor({timeout:8000})
  }finally{await app.close()}
})
