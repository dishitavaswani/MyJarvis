import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cpSync,mkdirSync,mkdtempSync,readdirSync,statSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {_electron as electron} from 'playwright-core'

const target=process.env.MYJARVIS_TEST_EXE
const size=dir=>readdirSync(dir).filter(f=>f.endsWith('.sqlite'))
  .reduce((sum,f)=>sum+statSync(join(dir,f)).size,0)

async function run(executablePath,profile,version,seed=false){
  const start=performance.now()
  const app=await electron.launch({executablePath,args:['--user-data-dir='+profile,'--use-fake-device-for-media-stream']})
  try{
    const page=await app.firstWindow()
    page.setDefaultTimeout(20000)
    await page.waitForSelector('textarea:not([readonly])')
    const ready=Math.round(performance.now()-start)
    assert.equal(await app.evaluate(({app})=>app.getPath('userData')),profile)
    assert.equal(await app.evaluate(({app})=>app.getVersion()),version)
    const box=page.getByLabel('Message',{exact:true})
    if(seed){
      await page.getByLabel('Mute',{exact:true}).click()
      await box.fill('Reply with OK.')
      await box.press('Enter')
      await page.waitForSelector('.assistant',{timeout:190000})
      await box.fill('Synthetic draft')
      await page.waitForFunction(async()=> (await window.jarvis.load()).draft==='Synthetic draft')
    }
    await page.getByLabel('Unmute',{exact:true}).waitFor()
    assert.equal(await box.inputValue(),'Synthetic draft')
    assert.equal(await page.locator('.user div').first().innerText(),'Reply with OK.')
    const answer=await page.locator('.assistant div').first().innerText()
    assert.ok(answer.trim())
    const rss=await app.evaluate(({app})=>app.getAppMetrics().reduce((n,m)=>n+m.memory.workingSetSize,0))
    console.log(version,{readyMs:ready,workingSetMiB:Math.round(rss/1024)})
    return answer
  }finally{await app.close()}
}

const versionUnderTest=process.env.MYJARVIS_TEST_VERSION??'2.1.2'
const sources=[['release','0.2.0'],['release/phase19','0.14.0'],['release/phase20','2.0.0'],['release/phase21','2.1.0'],['release/phase211','2.1.1']]
if(versionUnderTest==='2.2.0')sources.push(['release/phase212','2.1.2'])
for(const [folder,version] of sources){
  test('Backup, migrate and reopen '+version,async()=>{
    assert.ok(target,'Set MYJARVIS_TEST_EXE to the isolated release')
    mkdirSync('.test-run',{recursive:true})
    const root=mkdtempSync(resolve('.test-run','upgrade-'))
    const legacy=resolve(folder,'win-unpacked/MyJarvis.exe')
    const source=join(root,'source'),copy=join(root,'upgrade')
    const answer=await run(legacy,source,version,true)
    cpSync(source,copy,{recursive:true})
    assert.ok(size(copy)>0)
    for(let i=0;i<2;i++)assert.equal(await run(target,copy,versionUnderTest),answer)
    console.log('SQLite bytes',size(source),size(copy))
    assert.equal(await run(legacy,source,version),answer)
  })
}
