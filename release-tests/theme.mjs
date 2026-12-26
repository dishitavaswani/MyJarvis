import {test} from 'node:test'
import assert from 'node:assert/strict'
import {writeFileSync,mkdtempSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

test('Desktop and floating keyboard, scaling and voice feedback',async()=>{
  mkdirSync('.test-run',{recursive:true})
  const profile=mkdtempSync(resolve('.test-run','theme-'))
  const executablePath=process.env.MYJARVIS_TEST_EXE
  const app=await electron.launch({executablePath,args:['--user-data-dir='+profile,
    '--use-fake-device-for-media-stream',...(executablePath?[]:['.'])]})
  try{
    const page=await app.firstWindow()
    const screenshot=async name=>{
      const png=await app.evaluate(async({BrowserWindow})=>
        (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG())
      writeFileSync(resolve(profile,name+'.png'),png)
    }
    page.setDefaultTimeout(10000)
    await page.waitForSelector('textarea:not([readonly])')
    const button=name=>page.getByRole('button',{name,exact:true})
    for(const mode of ['desktop','floating']){
      if(mode==='floating'){
        await button('Float').press('Enter')
        await page.waitForSelector('.floating')
      }
      await page.locator('.orb').waitFor()
      await screenshot(mode+'-idle')
      for(const zoom of [1,1.25,1.5]){
        await app.evaluate(({BrowserWindow},factor)=>{
          BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(factor)
        },zoom)
        await page.waitForTimeout(200)
        const layout=await page.evaluate(()=>({
          width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,
          bottom:document.querySelector('.composer').getBoundingClientRect().bottom,
          background:getComputedStyle(document.body).backgroundColor
        }))
        console.log(mode,zoom,layout)
        assert.equal(layout.background,'rgb(12, 12, 11)')
        assert.ok(layout.scroll<=layout.width && layout.bottom<=layout.height+1)
      }
      await page.emulateMedia({reducedMotion:'reduce'})
      assert.equal(await page.locator('.orb').evaluate(el=>el.getAnimations().length),0)
      await page.getByLabel('Message',{exact:true}).focus()
      await page.keyboard.press('Tab')
      assert.ok(await button('Hold to talk').evaluate(el=>el.matches(':focus-visible')))
      await page.keyboard.down('F8')
      await page.locator('.wave[data-mode=input]').waitFor()
      await page.waitForFunction(()=>document.querySelector('.wave')?.style.getPropertyValue('--level'))
      assert.equal(await page.locator('.orb').count(),0)
      assert.ok(await page.locator('.wave').evaluate(el=>{
        const bounds=el.getBBox()
        return bounds.y>=-24 && bounds.y+bounds.height<=24
      }))
      await screenshot(mode+'-input')
      await page.keyboard.up('F8')
      await page.waitForSelector('textarea:not([readonly])',{timeout:60000})
      await page.emulateMedia({reducedMotion:'no-preference'})
      await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(1))
    }
    await button('Full app').press('Enter')
    await button('Float').waitFor()
  }finally{await app.close()}
})
