import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Live local routing uses 2B and 4B and bypasses inference for clock math',async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','routes-'))
  const executablePath=process.env.MYJARVIS_TEST_EXE
  assert.ok(executablePath)
  const app=await electron.launch({executablePath,args:['--user-data-dir='+profile]})
  try{
    const page=await app.firstWindow()
    await page.waitForSelector('textarea:not([readonly])')
    await page.getByLabel('Mute',{exact:true}).click()
    await app.evaluate(()=>{
      const original=globalThis.fetch
      globalThis.routes=[]
      globalThis.fetch=(url,options)=>{
        if(String(url).endsWith('/chat')){
          const request=JSON.parse(options.body)
          globalThis.routes.push([request.model,request.messages.length])
        }
        return original(url,options)
      }
    })
    const send=async(text,index)=>{
      const box=page.locator('textarea')
      await box.fill(text)
      await box.press('Enter')
      await page.locator('.assistant').nth(index).waitFor({timeout:185000})
    }
    await send('The design review is at 14:40. Reply only with OK.',0)
    await send('Push it back 45 minutes.',1)
    assert.match(await page.locator('.assistant div').last().innerText(),/^15:25/)
    await send('Hello Jarvis!',2)
    assert.deepEqual(await app.evaluate(()=>globalThis.routes),[['qwen3.5:4b',2],['qwen3.5:2b',2]])
    await page.getByRole('button',{name:'Models',exact:true}).click()
    await page.getByText(/Last task · qwen3.5:2b · quick · [0-9]+ ms/).waitFor()
  }finally{await app.close()}
})
